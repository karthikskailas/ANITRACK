/* ═══════════════════════════════════════════════
   popup.js — AniTrack Phase 5
   Added: Update Logic & Watch Detection
═══════════════════════════════════════════════ */

let currentAnime = null
let notionPageId = null

document.addEventListener("DOMContentLoaded", () => {
	// Settings Nav
	document.getElementById("btn-settings").onclick = () => {
		window.location.href = "settings.html"
	}
	if (document.getElementById("btn-goto-settings")) {
		document.getElementById("btn-goto-settings").onclick = () => {
			window.location.href = "settings.html"
		}
	}

	// Buttons
	document.getElementById("btn-add").onclick = handleAdd
	document.getElementById("btn-update").onclick = handleUpdate

	// Gate Check
	chrome.storage.local.get(["notionToken", "databaseId"], (cfg) => {
		if (!cfg.notionToken || !cfg.databaseId) {
			show("setup-gate")
			hide("main-view")
			return
		}
		hide("setup-gate")
		show("main-view")
		wakeBackground(() => extractAndDisplay())
	})
})

function wakeBackground(cb) {
	chrome.runtime.sendMessage({ type: "PING" }, () => {
		void chrome.runtime.lastError
		setTimeout(cb, 50)
	})
}

/* ─── Extract ─────────────────────────────────── */
function extractAndDisplay() {
	chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
		if (!tabs?.length) return
		chrome.tabs.sendMessage(
			tabs[0].id,
			{ type: "EXTRACT_ANIME" },
			(data) => {
				if (chrome.runtime.lastError) {
					setTimeout(() => {
						// Retry once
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

	// Fill Info
	set("title", data.title)
	set("eps", data.totalEpisodes ?? "-")
	set("status", data.status ?? "-")
	set("genres", data.genres?.length ? data.genres.join(", ") : "-")

	// If watching, pre-fill episode input
	if (data.isWatchPage && data.currentEp) {
		document.getElementById("inp-ep").value = data.currentEp
	}

	searchNotion(data.title)
}

/* ─── Search ──────────────────────────────────── */
function searchNotion(title) {
	show("notion-bar")
	setBadge("", "Searching...")
	hide("btn-add")
	hide("update-panel")

	chrome.runtime.sendMessage({ type: "SEARCH_NOTION", title }, (res) => {
		if (!res || res.error) {
			setBadge("error", "⚠ Error")
			return
		}

		if (res.found) {
			notionPageId = res.pageId
			setBadge("found", `✓ In Notion · ${res.status}`)

			// Show Update Panel
			show("update-panel")

			// Pre-fill Notion data
			document.getElementById("inp-status").value = res.status

			// Only overwrite Ep input if it wasn't already detected from page
			const epInput = document.getElementById("inp-ep")
			if (!epInput.value && res.currentEp) {
				epInput.value = res.currentEp
			}
		} else {
			setBadge("not-found", "✦ Not in Notion yet")
			show("btn-add")
		}
	})
}

/* ─── Actions ─────────────────────────────────── */
function handleAdd() {
	if (!currentAnime) return
	const btn = document.getElementById("btn-add")
	btn.disabled = true
	btn.textContent = "Adding..."

	chrome.runtime.sendMessage(
		{ type: "ADD_TO_NOTION", animeData: currentAnime },
		(res) => {
			if (res.success) {
				notionPageId = res.pageId
				setBadge("found", "✓ Added!")
				hide("btn-add")
				show("update-panel") // Allow immediate updates
				document.getElementById("inp-status").value = "To Watch"
			} else {
				setBadge("error", "⚠ Failed")
				btn.disabled = false
				btn.textContent = "+ Add"
			}
		},
	)
}

function handleUpdate() {
	if (!notionPageId) return
	const btn = document.getElementById("btn-update")
	btn.disabled = true
	btn.textContent = "Updating..."

	const status = document.getElementById("inp-status").value
	const ep = document.getElementById("inp-ep").value

	chrome.runtime.sendMessage(
		{
			type: "UPDATE_NOTION",
			pageId: notionPageId,
			updates: { status, currentEp: ep },
		},
		(res) => {
			btn.disabled = false
			btn.textContent = "Update Progress"
			if (res.success) {
				setBadge("found", `✓ Updated · ${status}`)
			} else {
				setBadge("error", "⚠ Update Failed")
			}
		},
	)
}

/* ─── UI ──────────────────────────────────────── */
function show(id) {
	document.getElementById(id)?.classList.remove("hidden")
}
function hide(id) {
	document.getElementById(id)?.classList.add("hidden")
}
function set(id, val) {
	const e = document.getElementById(id)
	if (e) e.textContent = val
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
	hide("update-panel")
	show("not-anime")
}
