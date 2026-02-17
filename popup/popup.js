let currentAnime = null
let notionPageId = null

document.addEventListener("DOMContentLoaded", () => {
	// Settings Nav
	const btnSettings = document.getElementById("btn-settings")
	if (btnSettings) {
		btnSettings.onclick = () => {
			window.location.href = "settings.html"
		}
	}
	
	const btnGotoSettings = document.getElementById("btn-goto-settings")
	if (btnGotoSettings) {
		btnGotoSettings.onclick = () => {
			window.location.href = "settings.html"
		}
	}

	// Buttons
	const btnAdd = document.getElementById("btn-add")
	if (btnAdd) btnAdd.onclick = handleAdd

	const btnUpdate = document.getElementById("btn-update")
	if (btnUpdate) btnUpdate.onclick = handleUpdate

	const btnWatch = document.getElementById("btn-watch")
	if (btnWatch) btnWatch.onclick = handleWatch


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
	set("japanese-title", data.japaneseTitle || data.title) // Fallback
	set("eps", data.totalEpisodes ? `${data.totalEpisodes} Episodes` : "Unknown")
	set("status", data.status ?? "-")
	set("score", data.score ? `${data.score} / 10` : "-")

	// Image
	const img = document.getElementById("hero-image")
	if (img && data.coverImage) {
		img.src = data.coverImage
	}

	// Genres (Tag system)
	const genreContainer = document.getElementById("genres")
	if (genreContainer) {
		genreContainer.innerHTML = ""
		if (data.genres && data.genres.length > 0) {
			data.genres.slice(0, 3).forEach(g => { // Limit to 3 tags
				const tag = document.createElement("span")
				tag.className = "tag"
				tag.textContent = g
				genreContainer.appendChild(tag)
			})
		} else {
			genreContainer.textContent = "-"
		}
	}

	// Progress
	if (data.isWatchPage && data.currentEp) {
		document.getElementById("inp-ep").value = data.currentEp
		updateProgressBar(data.currentEp, data.totalEpisodes)
	}

	searchNotion(data.title)
}

function updateProgressBar(current, total) {
	const text = document.getElementById("progress-text")
	const fill = document.getElementById("progress-fill")
	
	if (text) text.textContent = `${current} / ${total || "?"}`
	
	if (fill && total) {
		const pct = Math.min(100, Math.round((current / total) * 100))
		fill.style.width = `${pct}%`
	}
}

function searchNotion(title) {
	// Reset UI state
	hide("btn-add")
	hide("btn-watch")
	hide("update-panel") // Hide update controls initially
	
	setBadge("badge-animate", "Checking...")

	chrome.runtime.sendMessage({ type: "SEARCH_NOTION", title }, (res) => {
		if (!res || res.error) {
			setBadge("badge-error", "Error")
			return
		}

		if (res.found) {
			notionPageId = res.pageId
			setBadge("badge-success", "In Notion")

			// Intelligent UI Logic
			if (currentAnime.uiState === "WATCHING") {
				// User is watching -> Show Update Controls
				show("update-panel")
			} else {
				// User is browsing -> Show Watch Button (to resume)
				show("btn-watch")
			}

			// Pre-fill Notion data for update panel (even if hidden, good to have ready)
			const statusSelect = document.getElementById("inp-status")
			if (statusSelect && res.status) statusSelect.value = res.status

			// Only overwrite Ep input if it wasn't already detected from page
			const epInput = document.getElementById("inp-ep")
			if (epInput && !epInput.value && res.currentEp) {
				epInput.value = res.currentEp
				updateProgressBar(res.currentEp, currentAnime.totalEpisodes)
			}
			
			// Store notion data for watch redirection
			currentAnime.notionData = res

		} else {
			setBadge("badge-neutral", "Not in Notion yet")
			show("btn-add")
		}
	})
}


/* ─── Actions ─────────────────────────────────── */
function handleAdd() {
	if (!currentAnime) return
	const btn = document.getElementById("btn-add")
	const originalText = btn.innerHTML
	btn.disabled = true
	btn.textContent = "Adding..."

	chrome.runtime.sendMessage(
		{ type: "ADD_TO_NOTION", animeData: currentAnime },
		(res) => {
			if (res.success) {
				notionPageId = res.pageId
				setBadge("badge-success", "Added!")
				hide("btn-add")
				
				// Transition to Update state
				show("update-panel")
				document.getElementById("inp-status").value = "To Watch"
			} else {
				setBadge("badge-error", "Failed")
				btn.disabled = false
				btn.innerHTML = originalText
			}
		},
	)
}

function handleUpdate() {
	if (!notionPageId) return
	const btn = document.getElementById("btn-update")
	// Visual feedback on button
	btn.style.opacity = "0.7"

	const status = document.getElementById("inp-status").value
	const ep = document.getElementById("inp-ep").value

	chrome.runtime.sendMessage(
		{
			type: "UPDATE_NOTION",
			pageId: notionPageId,
			updates: { status, currentEp: ep },
		},
		(res) => {
			btn.style.opacity = "1"
			if (res.success) {
				setBadge("badge-success", `Updated · ${status}`)
				updateProgressBar(ep, currentAnime.totalEpisodes)
			} else {
				setBadge("badge-error", "Update Failed")
			}
		},
	)
}

function handleWatch() {
	if (!currentAnime) return
	
	// Priority 1: Use the "Watch Now" button href from the page if available
	if (currentAnime.watchNowHref) {
		let targetUrl = currentAnime.watchNowHref
		// If relative path, prepend origin
		if (targetUrl.startsWith("/")) {
			const origin = new URL(currentAnime.url).origin
			targetUrl = origin + targetUrl
		}
		chrome.tabs.create({ url: targetUrl })
		return
	}

	// Priority 2: Fallback logic (append ep param)
	if (currentAnime.notionData) {
		const targetEp = currentAnime.notionData.currentEp || 1
		let nextUrl = currentAnime.url
		if (!nextUrl.includes("ep=")) {
			if (nextUrl.includes("?")) {
				nextUrl += `&ep=${targetEp}`
			} else {
				nextUrl += `?ep=${targetEp}`
			}
		}
		chrome.tabs.create({ url: nextUrl })
	} else {
		// Just open current url
		chrome.tabs.create({ url: currentAnime.url })
	}
}



/* ─── UI ──────────────────────────────────────── */
function show(id) {
	const el = document.getElementById(id)
	if (el) el.classList.remove("hidden")
	
	// Special handling for flex/block restoration if needed, 
	// but CSS handles display:none removal well enough usually.
	if (id === "update-panel" && el) {
		// Ensure the parent footer is visible if we want specific styling
		// element is inside footer, so removal of hidden shows it.
	}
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
	const t = document.getElementById("badge-text")
	if (b) {
		// Reset classes
		b.className = "status-badge"
		b.classList.add(type)
	}
	if (t) t.textContent = text
}

function showNotAnime() {
	hide("anime-card")
	hide("hero-image") // Hide image too if not anime
	const h2 = document.getElementById("title")
	if (h2) h2.textContent = "No Anime Detected"
	
	hide("update-panel")
	hide("btn-add") // Ensure add button is gone
	show("not-anime")
}
