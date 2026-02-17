/* ═══════════════════════════════════════════════
   popup.js — AniTrack (Fixed UI Logic)
═══════════════════════════════════════════════ */

let currentAnime = null

document.addEventListener("DOMContentLoaded", () => {
	// 1. Settings Navigation (Using window.location.replace for robust nav)
	const btnSettings = document.getElementById("btn-settings")
	if (btnSettings) {
		btnSettings.onclick = () => {
			window.location.href = "settings.html"
		}
	}

	const btnGoto = document.getElementById("btn-goto-settings")
	if (btnGoto) {
		btnGoto.onclick = () => {
			window.location.href = "settings.html"
		}
	}

	// 2. Add Button Logic
	const btnAdd = document.getElementById("btn-add")
	if (btnAdd) {
		btnAdd.onclick = handleAdd
	}

	// 3. Check Settings & Start
	chrome.storage.local.get(["notionToken", "databaseId"], (cfg) => {
		if (!cfg.notionToken || !cfg.databaseId) {
			show("setup-gate")
			hide("main-view")
			return
		}

		hide("setup-gate")
		show("main-view")

		// Wake background -> Extract -> Search
		wakeBackground(() => extractAndDisplay())
	})
})

/* ─── Core Logic ──────────────────────────────── */

function wakeBackground(callback) {
	chrome.runtime.sendMessage({ type: "PING" }, () => {
		void chrome.runtime.lastError
		setTimeout(callback, 50)
	})
}

function extractAndDisplay() {
	chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
		if (!tabs?.length) return

		chrome.tabs.sendMessage(
			tabs[0].id,
			{ type: "EXTRACT_ANIME" },
			(data) => {
				if (chrome.runtime.lastError) {
					// Retry once if content script was asleep
					setTimeout(() => {
						chrome.tabs.sendMessage(
							tabs[0].id,
							{ type: "EXTRACT_ANIME" },
							(d2) => processData(d2),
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

	currentAnime = data

	// Fill UI
	set("title", data.title)
	set("eps", data.totalEpisodes ?? "N/A")
	set("format", data.format ?? "N/A")
	set("status", data.status ?? "N/A")
	set("year", data.year ?? "N/A")
	set("studio", data.studio ?? "N/A")
	set("genres", data.genres?.length ? data.genres.join(", ") : "N/A")

	searchNotion(data.title)
}

/* ─── Notion Interaction ──────────────────────── */

function searchNotion(title) {
	show("notion-bar")
	setBadge("", "Searching Notion...")
	hide("btn-add") // Hide button while searching

	chrome.runtime.sendMessage({ type: "SEARCH_NOTION", title }, (result) => {
		if (chrome.runtime.lastError || !result) {
			setBadge("error", "⚠ Connection failed")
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
			// NOT FOUND -> SHOW BUTTON
			setBadge("not-found", "✦ Not in Notion yet")
			show("btn-add")
		}
	})
}

function handleAdd() {
	if (!currentAnime) return

	const btn = document.getElementById("btn-add")
	btn.disabled = true
	btn.textContent = "Adding..."

	chrome.runtime.sendMessage(
		{ type: "ADD_TO_NOTION", animeData: currentAnime },
		(result) => {
			btn.disabled = false
			btn.textContent = "+ Add to Notion"

			if (result && result.success) {
				setBadge("found", `✓ Added · ${result.status}`)
				hide("btn-add") // Hide button on success
			} else {
				setBadge("error", `⚠ ${result?.error || "Error"}`)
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
function set(id, val) {
	const el = document.getElementById(id)
	if (el) el.textContent = val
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
