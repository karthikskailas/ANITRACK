/* ═══════════════════════════════════════════════
   background.js — AniTrack
   Fixed: Language is now multi_select
═══════════════════════════════════════════════ */

chrome.runtime.onInstalled.addListener(() => {
	console.log("AniTrack installed ✅")
})

/* ─── Message Router ──────────────────────────── */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	// CRITICAL: return true must be at the TOP LEVEL
	if (msg.type === "PING") {
		sendResponse({ pong: true })
	} else if (msg.type === "SEARCH_NOTION") {
		handleSearch(msg.title)
			.then(sendResponse)
			.catch((err) => sendResponse({ error: String(err) }))
	} else if (msg.type === "ADD_TO_NOTION") {
		handleAdd(msg.animeData)
			.then(sendResponse)
			.catch((err) => sendResponse({ error: String(err) }))
	} else {
		sendResponse({ error: "unknown_message_type" })
	}
	return true
})

/* ─── SEARCH ──────────────────────────────────── */
async function handleSearch(title) {
	const s = await getSettings()
	if (!s.notionToken || !s.databaseId) {
		return { error: "missing_settings" }
	}

	const titleProp = s.notionTitleProp || "Title"

	const res = await notionFetch(
		`https://api.notion.com/v1/databases/${s.databaseId}/query`,
		s.notionToken,
		"POST",
		{
			filter: {
				property: titleProp,
				title: { contains: title },
			},
			page_size: 1,
		},
	)

	const data = await res.json()

	if (!res.ok) {
		console.error("Notion search error:", data)
		return { error: data.message || "notion_error" }
	}

	if (data.results.length === 0) {
		return { found: false }
	}

	const page = data.results[0]
	const statusProp = s.notionStatusProp || "Status"
	const status = page.properties[statusProp]?.select?.name || "Unknown"
	const pageId = page.id

	return { found: true, status, pageId }
}

/* ─── ADD ─────────────────────────────────────── */
async function handleAdd(anime) {
	const s = await getSettings()
	if (!s.notionToken || !s.databaseId) {
		return { error: "missing_settings" }
	}

	const platform = anime.platform || s.defaultPlatform || "HiAnime"
	const language = anime.language || s.defaultLanguage || "Japanese"
	const status = s.defaultStatus || "To Watch"

	// Build Properties
	const properties = {}

	// 1. Title
	properties["Title"] = {
		title: [{ text: { content: anime.title } }],
	}

	// 2. Status
	properties["Status"] = {
		select: { name: status },
	}

	// 3. Genre (Multi-select)
	if (anime.genres && anime.genres.length > 0) {
		properties["Genre"] = {
			multi_select: anime.genres.map((g) => ({ name: g })),
		}
	}

	// 4. Year (Number)
	if (anime.year) {
		properties["Year"] = { number: anime.year }
	}

	// 5. Total Episodes (Number)
	if (anime.totalEpisodes) {
		properties["Total Eps"] = { number: anime.totalEpisodes }
	}

	// 6. Platform (Select)
	if (platform) {
		properties["Platform"] = { select: { name: platform } }
	}

	// 7. Format (Select)
	if (anime.format) {
		properties["Format"] = { select: { name: anime.format } }
	}

	// 8. Language (FIXED: Now Multi-select)
	if (language) {
		properties["Language"] = {
			multi_select: [{ name: language }], // <--- This was the fix
		}
	}

	// 9. Seasons (Number)
	properties["Seasons"] = { number: 1 }

	console.log("AniTrack Adding:", properties)

	const res = await notionFetch(
		"https://api.notion.com/v1/pages",
		s.notionToken,
		"POST",
		{
			parent: { database_id: s.databaseId },
			properties,
		},
	)

	const data = await res.json()

	if (!res.ok) {
		console.error("Notion add error:", data)
		// Extract specific error message from Notion response if possible
		const msg = data.message || "add_failed"
		return { error: msg }
	}

	return { success: true, pageId: data.id, status }
}

/* ─── Helper ──────────────────────────────────── */
function notionFetch(url, token, method, body) {
	return fetch(url, {
		method,
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
			"Notion-Version": "2022-06-28",
		},
		body: JSON.stringify(body),
	})
}

function getSettings() {
	return new Promise((resolve) => chrome.storage.local.get(null, resolve))
}
