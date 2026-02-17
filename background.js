/* ═══════════════════════════════════════════════
   background.js — AniTrack Phase 6
   Fixed: Title Link & Force Format "Anime"
═══════════════════════════════════════════════ */

chrome.runtime.onInstalled.addListener(() => {
	console.log("AniTrack installed ✅")
})

/* ─── Message Router ──────────────────────────── */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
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
	} else if (msg.type === "UPDATE_NOTION") {
		handleUpdate(msg.pageId, msg.updates)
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
	if (!s.notionToken || !s.databaseId) return { error: "missing_settings" }

	const titleProp = s.notionTitleProp || "Title"

	const res = await notionFetch(
		`https://api.notion.com/v1/databases/${s.databaseId}/query`,
		s.notionToken,
		"POST",
		{
			filter: { property: titleProp, title: { contains: title } },
			page_size: 1,
		},
	)

	const data = await res.json()
	if (!res.ok) return { error: data.message || "notion_error" }
	if (data.results.length === 0) return { found: false }

	const page = data.results[0]
	const statusProp = s.notionStatusProp || "Status"
	const status = page.properties[statusProp]?.select?.name || "Unknown"

	// Read Current Episode
	const currentEp = page.properties["Current Ep"]?.number || 0

	return { found: true, status, pageId: page.id, currentEp }
}

/* ─── ADD (Fixed Title Link & Format) ─────────── */
async function handleAdd(anime) {
	const s = await getSettings()
	if (!s.notionToken || !s.databaseId) return { error: "missing_settings" }

	const platform = anime.platform || s.defaultPlatform || "HiAnime"
	const language = anime.language || s.defaultLanguage || "Japanese"
	const status = s.defaultStatus || "To Watch"

	// 1. Build Properties
	const properties = {}

	// LINKED TITLE: This makes the text clickable
	properties["Title"] = {
		title: [
			{
				text: {
					content: anime.title,
					link: { url: anime.url }, // <--- The magic link
				},
			},
		],
	}

	properties["Status"] = { select: { name: status } }

	if (anime.genres?.length)
		properties["Genre"] = {
			multi_select: anime.genres.map((g) => ({ name: g })),
		}
	if (anime.year) properties["Year"] = { number: anime.year }
	if (anime.totalEpisodes)
		properties["Total Eps"] = { number: anime.totalEpisodes }
	if (platform) properties["Platform"] = { select: { name: platform } }

	// FORCE FORMAT TO "Anime" (Overriding 'TV', 'Movie' etc.)
	properties["Format"] = { select: { name: "Anime" } }

	if (language)
		properties["Language"] = { multi_select: [{ name: language }] }

	properties["Seasons"] = { number: 1 }
	properties["Current Ep"] = { number: 0 }

	// 2. Build Payload with Cover & Content
	const bodyPayload = {
		parent: { database_id: s.databaseId },
		properties,
		icon: { type: "emoji", emoji: "⛩️" },
	}

	if (anime.coverImage) {
		bodyPayload.cover = {
			type: "external",
			external: { url: anime.coverImage },
		}
		bodyPayload.children = [
			{
				object: "block",
				type: "image",
				image: {
					type: "external",
					external: { url: anime.coverImage },
				},
			},
		]
	}

	const res = await notionFetch(
		"https://api.notion.com/v1/pages",
		s.notionToken,
		"POST",
		bodyPayload,
	)

	const data = await res.json()
	if (!res.ok) {
		console.error("Notion Add Failed:", data)
		return { error: data.message || "add_failed" }
	}

	return { success: true, pageId: data.id, status }
}

/* ─── UPDATE ──────────────────────────────────── */
async function handleUpdate(pageId, updates) {
	const s = await getSettings()

	const properties = {}
	if (updates.status)
		properties["Status"] = { select: { name: updates.status } }
	if (updates.currentEp !== undefined)
		properties["Current Ep"] = { number: Number(updates.currentEp) }

	const res = await notionFetch(
		`https://api.notion.com/v1/pages/${pageId}`,
		s.notionToken,
		"PATCH",
		{ properties },
	)

	const data = await res.json()
	if (!res.ok) return { error: data.message || "update_failed" }

	return { success: true, status: updates.status }
}

/* ─── Helpers ─────────────────────────────────── */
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
