/* ═══════════════════════════════════════════════
   popup.js — AniTrack
═══════════════════════════════════════════════ */

let currentAnime = null

document.addEventListener("DOMContentLoaded", () => {
	// 1. Hook up Settings Button immediately
	const btnSettings = document.getElementById("btn-settings")
	if (btnSettings) {
		btnSettings.onclick = () => {
			window.location.href = "settings.html"
		}
	}

	const btnAdd = document.getElementById("btn-add")
	if (btnAdd) {
		btnAdd.onclick = handleAdd
	}

	const btnGoto = document.getElementById("btn-goto-settings")
	if (btnGoto) {
		btnGoto.onclick = () => {
			window.location.href = "settings.html"
		}
	}

	// 2. Check Storage (Setup Gate)
	chrome.storage.local.get(["notionToken", "databaseId"], (cfg) => {
		if (!cfg.notionToken || !cfg.databaseId) {
			show("setup-gate")
			hide("main-view")
			return
		}

		hide("setup-gate")
		show("main-view")

		// 3. Wake Background & Extract
		wakeBackground(() => extractAndDisplay())
	})
})

/* ─── Wake the Service Worker ─────────────────── */
function wakeBackground(callback) {
	// Sends a harmless ping to ensure background.js is running
	chrome.runtime.sendMessage({ type: "PING" }, () => {
		void chrome.runtime.lastError // Suppress errors
		setTimeout(callback, 50) // Wait 50ms for wake
	})
}

/* ─── Extract Data from Page ──────────────────── */
function extractAndDisplay() {
	chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
		if (!tabs?.length) return

		// Send message to content.js
		chrome.tabs.sendMessage(
			tabs[0].id,
			{ type: "EXTRACT_ANIME" },
			(data) => {
				// Retry logic if content script wasn't ready
				if (chrome.runtime.lastError) {
					console.log("Content script sleeping... retrying.")
					setTimeout(() => {
						chrome.tabs.sendMessage(
							tabs[0].id,
							{ type: "EXTRACT_ANIME" },
							(data2) => processData(data2),
						)
					}, 500)
					return
				}
				processData(data)
			},
		)
	})
}

function processData(data) {
	if (!data || !data.title) {
		showNotAnime()
		return
	}
	populateUI(data)
	searchNotion(data.title)
}

function populateUI(data) {
	currentAnime = data

	set("title", data.title)
	set("eps", data.totalEpisodes ?? "N/A")
	set("format", data.format ?? "N/A")
	set("status", data.status ?? "N/A")
	set("year", data.year ?? "N/A")
	set("studio", data.studio ?? "N/A")
	set("genres", data.genres?.length ? data.genres.join(", ") : "N/A")
}

/* ─── Search Notion ───────────────────────────── */
function searchNotion(title) {
	show("notion-bar")
	setBadge("", "Searching Notion...")
	hide("btn-add")

	chrome.runtime.sendMessage({ type: "SEARCH_NOTION", title }, (result) => {
		if (chrome.runtime.lastError) {
			setBadge("error", "⚠ Connection failed")
			return
		}

		if (!result) {
			setBadge("error", "⚠ No response")
			return
		}

		if (result.error) {
			setBadge("error", `⚠ ${result.error}`)
			return
		}

		if (result.found) {
			setBadge("found", `✓ In Notion · ${result.status}`)
			hide("btn-add")
		} else {
			setBadge("not-found", "✦ Not in Notion yet")
			show("btn-add")
		}
	})
}

/* ─── Add to Notion ───────────────────────────── */
function handleAdd() {
	if (!currentAnime) return

	const btn = document.getElementById("btn-add")
	btn.disabled = true
	btn.textContent = "Adding..."
	setBadge("", "Adding to Notion...")

	chrome.runtime.sendMessage(
		{ type: "ADD_TO_NOTION", animeData: currentAnime },
		(result) => {
			btn.disabled = false
			btn.textContent = "+ Add to Notion"

			if (chrome.runtime.lastError) {
				setBadge("error", "⚠ Connection failed")
				return
			}

			if (result.error) {
				setBadge("error", `⚠ ${result.error}`)
			} else {
				setBadge("found", `✓ Added · ${result.status}`)
				hide("btn-add")
			}
		},
	)
}

/* ─── UI Helpers ──────────────────────────────── */
function show(id) {
	document.getElementById(id)?.classList.remove("hidden")
}
function hide(id) {
	document.getElementById(id)?.classList.add("hidden")
}
function set(id, text) {
	const el = document.getElementById(id)
	if (el) el.textContent = text
}
function setBadge(type, text) {
	const b = document.getElementById("notion-badge")
	if (b) {
		b.className = "status-badge " + type
		b.textContent = text
	}
}
function showNotAnime() {
	hide("anime-card")
	hide("notion-bar")
	show("not-anime")
}
