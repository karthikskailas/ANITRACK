console.log("AniTrack content script loaded ✅")

/* ─── helpers ─────────────────────────────────── */
function getText(el) {
	if (!el) return null
	// Collapse internal whitespace/newlines (HiAnime title has embedded newlines)
	return el.textContent.replace(/\s+/g, " ").trim()
}

/* ─── extractor ───────────────────────────────── */
function extractAnimeData() {
	// Guard: only run on anime detail pages
	const titleEl = document.querySelector("h2.film-name.dynamic-name")
	if (!titleEl) {
		console.log("AniTrack: not an anime detail page")
		return null
	}

	// Collapse newlines that HiAnime embeds inside <h2>
	const title = titleEl.textContent.replace(/\s+/g, " ").trim()

	const coverImage = document.querySelector(".film-poster-img")?.src || null

	const totalEpisodesText = getText(
		document.querySelector(".tick-item.tick-eps"),
	)
	const totalEpisodes = totalEpisodesText ? Number(totalEpisodesText) : null

	// Format & Duration live inside .tick as <span class="item">
	const statItems = Array.from(
		document.querySelectorAll(".tick span.item"),
	).map((el) => el.textContent.trim())

	const format =
		statItems.find((v) =>
			["TV", "Movie", "OVA", "ONA", "Special"].includes(v),
		) || null

	const duration = statItems.find((v) => /^\d+m$/.test(v)) || null

	// KEY FIX: scope to .anisc-info to avoid matching the site-wide genre nav
	// Without .anisc-info, this selector returns all 40+ nav genres instead of the anime's
	const genres = Array.from(
		document.querySelectorAll(".anisc-info .item.item-list a"),
	)
		.map((el) => el.textContent.trim())
		.filter(Boolean)

	// Find value next to a labelled .item-head — scoped to .anisc-info
	function getInfoValue(label) {
		const heads = document.querySelectorAll(".anisc-info .item-head")
		const head = Array.from(heads).find(
			(el) => el.textContent.trim() === label,
		)
		return getText(head?.nextElementSibling)
	}

	const status = getInfoValue("Status:")
	const studio = getInfoValue("Studios:")
	const producer = getInfoValue("Producers:")
	const aired = getInfoValue("Aired:")
	const premiered = getInfoValue("Premiered:")
	const malScore = getInfoValue("MAL Score:")

	// Pull year from aired string e.g. "Jan 3, 2026 to ?"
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

/* ─── single message listener ─────────────────── */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (msg.type === "EXTRACT_ANIME") {
		sendResponse(extractAnimeData())
	}
})
