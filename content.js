console.log("AniTrack content script loaded ✅")

function getText(el) {
	if (!el) return null
	return el.textContent.replace(/\s+/g, " ").trim()
}

function extractAnimeData() {
	const isWatchPage = window.location.href.includes("/watch/")
	const hasEpParam = window.location.href.includes("ep=")

	// Determine UI State based on URL
	let uiState = "BROWSING"
	if (hasEpParam) {
		uiState = "WATCHING"
	}


	const titleEl = document.querySelector(
		".film-name.dynamic-name, .film-name .dynamic-name",
	)
	if (!titleEl) {
		console.log("AniTrack: No title found")
		return null
	}
	const title = getText(titleEl)

	const coverImage = document.querySelector(".film-poster-img")?.src || null
	const totalEpisodesText = getText(
		document.querySelector(".tick-item.tick-eps"),
	)
	const totalEpisodes = totalEpisodesText ? Number(totalEpisodesText) : null

	const statItems = Array.from(document.querySelectorAll(".tick .item")).map(
		(el) => el.textContent.trim(),
	)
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
	const aired = getInfoValue("Aired:")
	const yearMatch = aired?.match(/\d{4}/)
	const year = yearMatch ? Number(yearMatch[0]) : null

	let currentEp = null
	if (isWatchPage) {
		const activeEpEl = document.querySelector(
			".ep-item.active, .ssl-item.active",
		)
		if (activeEpEl) {
			const num =
				activeEpEl.getAttribute("data-number") ||
				activeEpEl.textContent.trim()
			currentEp = num ? Number(num) : null
		}
	}

	// Extract Japanese Title (Synonyms/Japanese)
	const japaneseTitle = getInfoValue("Japanese:") || getInfoValue("Synonyms:") || null

	// Extract Score (MAL Score)
	const score = getInfoValue("MAL Score:") || null

	// Extract Watch Now Link (for Continue Watching)
	const watchNowEl = document.querySelector(".btn.btn-play") || document.querySelector("a.btn-play")
	const watchNowHref = watchNowEl ? watchNowEl.getAttribute("href") : null


	return {
		title,
		coverImage,
		totalEpisodes,
		currentEp,
		format,
		duration,
		genres,
		status,
		studio,
		year,
		japaneseTitle,
		score,
		language: "Japanese",
		platform: "HiAnime",
		url: window.location.href,
		isWatchPage,
		uiState,
		watchNowHref
	}
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (msg.type === "EXTRACT_ANIME") {
		sendResponse(extractAnimeData())
	}
})
