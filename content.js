console.log("AniTrack content script loaded ✅")

/* ─── Helpers ─────────────────────────────────── */
function getText(el) {
	if (!el) return null
	return el.textContent.replace(/\s+/g, " ").trim()
}

/* ─── Extractor ───────────────────────────────── */
function extractAnimeData() {
	// 1. Title (HiAnime specific)
	const titleEl = document.querySelector("h2.film-name.dynamic-name")
	if (!titleEl) {
		console.log("AniTrack: No title found (not an anime page)")
		return null
	}
	const title = getText(titleEl)

	// 2. Cover Image
	const coverImage = document.querySelector(".film-poster-img")?.src || null

	// 3. Episodes
	const totalEpisodesText = getText(
		document.querySelector(".tick-item.tick-eps"),
	)
	const totalEpisodes = totalEpisodesText ? Number(totalEpisodesText) : null

	// 4. Stats (Format, Duration, Year)
	// We select all items in the tick bar
	const statItems = Array.from(document.querySelectorAll(".tick .item")).map(
		(el) => el.textContent.trim(),
	)

	const format =
		statItems.find((v) =>
			["TV", "Movie", "OVA", "ONA", "Special"].includes(v),
		) || null
	const duration = statItems.find((v) => /^\d+m$/.test(v)) || null

	// 5. Genres
	const genres = Array.from(
		document.querySelectorAll(".anisc-info .item.item-list a"),
	)
		.map((el) => el.textContent.trim())
		.filter(Boolean)

	// 6. Metadata Helpers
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

	// Year extraction from "Aired" string (e.g., "Jan 3, 2026 to ?")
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
		year,
		language: "Japanese",
		platform: "HiAnime",
		url: window.location.href,
	}

	console.log("AniTrack Extracted:", data)
	return data
}

/* ─── Message Listener ────────────────────────── */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (msg.type === "EXTRACT_ANIME") {
		sendResponse(extractAnimeData())
	}
})
