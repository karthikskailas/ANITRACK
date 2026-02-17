document.addEventListener("DOMContentLoaded", () => {
	chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
		if (!tabs || tabs.length === 0) {
			showError("No active tab found")
			return
		}

		chrome.tabs.sendMessage(
			tabs[0].id,
			{ type: "EXTRACT_ANIME" },
			(data) => {
				// Content script not injected yet (e.g. chrome:// pages, new tab)
				if (chrome.runtime.lastError) {
					showError("Reload the page, then try again")
					console.warn("AniTrack:", chrome.runtime.lastError.message)
					return
				}

				// Content script loaded but page is not an anime detail page
				if (!data || !data.title) {
					showError("Not an anime detail page")
					return
				}

				// Populate all fields
				set("title", data.title)
				set("eps", data.totalEpisodes ?? "N/A")
				set("format", data.format ?? "N/A")
				set("status", data.status ?? "N/A")
				set("year", data.year ?? "N/A")
				set(
					"genres",
					data.genres?.length ? data.genres.join(", ") : "N/A",
				)
				set("studio", data.studio ?? "N/A")

				console.log("AniTrack popup received:", data)
			},
		)
	})
})

function set(id, value) {
	const el = document.getElementById(id)
	if (el) el.textContent = value
}

function showError(msg) {
	const err = document.getElementById("error-msg")
	const card = document.querySelector(".card")
	if (err) {
		err.textContent = msg
		err.classList.remove("hidden")
	}
	if (card) {
		card.classList.add("hidden")
	}
}
