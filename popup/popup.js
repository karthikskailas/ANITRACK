/* ═══════════════════════════════════════════════
   popup.js
   Flow:
   1. Check settings → gate or main view
   2. Extract anime data from page  
   3. Search Notion → show result in bar
═══════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {
	// ── Gear button → settings (same folder) ─────
	document.getElementById("btn-settings")?.addEventListener("click", () => {
		window.location.href = "settings.html"
	})

	// ── Setup gate CTA ────────────────────────────
	document
		.getElementById("btn-goto-settings")
		?.addEventListener("click", () => {
			window.location.href = "settings.html"
		})

	// ── Step 1: Gate check ────────────────────────
	chrome.storage.local.get(["notionToken", "databaseId"], (cfg) => {
		console.log("AniTrack: settings check →", {
			hasToken: !!cfg.notionToken,
			hasDbId: !!cfg.databaseId,
		})

		const ready = !!(cfg.notionToken && cfg.databaseId)

		if (!ready) {
			show("setup-gate")
			hide("main-view")
			return
		}

		hide("setup-gate")
		show("main-view")
		extractAndDisplay()
	})
})

/* ─── Extract from content script ───────────── */
function extractAndDisplay() {
	chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
		if (!tabs || tabs.length === 0) {
			showNotAnime("No active tab found")
			return
		}

		chrome.tabs.sendMessage(
			tabs[0].id,
			{ type: "EXTRACT_ANIME" },
			(data) => {
				if (chrome.runtime.lastError) {
					console.warn("AniTrack:", chrome.runtime.lastError.message)
					showNotAnime("Reload the page, then try again.")
					return
				}

				if (!data || !data.title) {
					showNotAnime()
					return
				}

				// Fill fields
				set("title", data.title)
				set("eps", data.totalEpisodes ?? "N/A")
				set("format", data.format ?? "N/A")
				set("status", data.status ?? "N/A")
				set("year", data.year ?? "N/A")
				set("studio", data.studio ?? "N/A")
				set(
					"genres",
					data.genres?.length ? data.genres.join(", ") : "N/A",
				)

				console.log("AniTrack extracted:", data)

				// Step 3: search Notion
				searchNotion(data.title)
			},
		)
	})
}

/* ─── Search Notion via background ──────────── */
function searchNotion(title) {
	const bar = document.getElementById("notion-bar")
	const badge = document.getElementById("notion-badge")
	if (!bar || !badge) return

	bar.classList.remove("hidden")
	badge.className = "status-badge"
	badge.textContent = "Searching..."

	chrome.runtime.sendMessage({ type: "SEARCH_NOTION", title }, (result) => {
		if (chrome.runtime.lastError) {
			setBadge("error", "⚠ Background error")
			console.error(chrome.runtime.lastError)
			return
		}

		if (!result) {
			setBadge("error", "⚠ No response")
			return
		}
		if (result.error === "missing_settings") {
			setBadge("error", "⚠ Check settings")
			return
		}
		if (result.error === "network_error") {
			setBadge("error", "⚠ Network error")
			return
		}
		if (result.error) {
			setBadge("error", `⚠ ${result.error}`)
			return
		}

		if (result.found) {
			setBadge("found", `✓ In Notion  ·  ${result.status ?? "No status"}`)
		} else {
			setBadge("not-found", "✦ Not in Notion yet")
		}
	})
}

/* ─── helpers ────────────────────────────────── */
function set(id, value) {
	const el = document.getElementById(id)
	if (el) el.textContent = value
}

function show(id) {
	document.getElementById(id)?.classList.remove("hidden")
}

function hide(id) {
	document.getElementById(id)?.classList.add("hidden")
}

function showNotAnime(msg) {
	hide("anime-card")
	hide("notion-bar")
	const el = document.getElementById("not-anime")
	if (el) {
		el.classList.remove("hidden")
		if (msg) el.textContent = msg
	}
}

function setBadge(type, text) {
	const badge = document.getElementById("notion-badge")
	if (!badge) return
	badge.className = `status-badge ${type}`
	badge.textContent = text
}
