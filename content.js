console.log("AniTrack content script loaded ✅")

/* ─── helpers ─────────────────────────────────── */
function getText(el) {
	if (!el) return null
	return el.textContent.replace(/\s+/g, " ").trim()
}

/* ─── extractor ───────────────────────────────── */
function extractAnimeData() {
	const titleEl = document.querySelector("h2.film-name.dynamic-name")
	if (!titleEl) {
		console.log("AniTrack: not an anime detail page")
		return null
	}

	const title = titleEl.textContent.replace(/\s+/g, " ").trim()
	const coverImage = document.querySelector(".film-poster-img")?.src || null

	const totalEpisodesText = getText(
		document.querySelector(".tick-item.tick-eps"),
	)
	const totalEpisodes = totalEpisodesText ? Number(totalEpisodesText) : null

	const statItems = Array.from(
		document.querySelectorAll(".tick span.item"),
	).map((el) => el.textContent.trim())

	const format =
		statItems.find((v) =>
			["TV", "Movie", "OVA", "ONA", "Special"].includes(v),
		) || null
	const duration = statItems.find((v) => /^\d+m$/.test(v)) || null

	const genres = Array.from(
		document.querySelectorAll(".anisc-info .item.item-list a"),
	)
		.map((el) => el.textContent.trim())
		.filter(Boolean)

	function getInfoValue(label) {
		const head = Array.from(
			document.querySelectorAll(".anisc-info .item-head"),
		).find((el) => el.textContent.trim() === label)
		return getText(head?.nextElementSibling)
	}

	const status = getInfoValue("Status:")
	const studio = getInfoValue("Studios:")
	const producer = getInfoValue("Producers:")
	const aired = getInfoValue("Aired:")
	const premiered = getInfoValue("Premiered:")
	const malScore = getInfoValue("MAL Score:")

	const yearMatch = aired?.match(/\d{4}/)
	const year = yearMatch ? Number(yearMatch[0]) : null

	const data = {
		title,
		coverImage,
		totalEpisodes,
		format,
		duration,
		genres,
		status,
		studio,
		producer,
		aired,
		premiered,
		malScore,
		year,
		language: "Japanese",
		platform: "HiAnime",
		url: window.location.href,
	}

	console.log("AniTrack extracted:", data)
	return data
}

/* ─── message listener ────────────────────────── */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (msg.type === "EXTRACT_ANIME") {
		sendResponse(extractAnimeData())
	}
})
