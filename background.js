chrome.runtime.onInstalled.addListener(() => {
	console.log("AniTrack installed ✅")
})

/* ─────────────────────────────────────────────────
   Message handler — all Notion API calls go here.
   Popup and content scripts NEVER call Notion directly.
   This is the only place that touches the API token.
───────────────────────────────────────────────── */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	if (msg.type === "SEARCH_NOTION") {
		handleNotionSearch(msg.title).then(sendResponse)
		return true // ← CRITICAL: keeps channel open for async response
	}
})

/* ─── Notion: search database by title ─────────── */
async function handleNotionSearch(title) {
	const settings = await getSettings()

	if (!settings.notionToken || !settings.databaseId) {
		return { error: "missing_settings" }
	}

	try {
		const response = await fetch(
			`https://api.notion.com/v1/databases/${settings.databaseId}/query`,
			{
				method: "POST",
				headers: {
					Authorization: `Bearer ${settings.notionToken}`,
					"Content-Type": "application/json",
					"Notion-Version": "2022-06-28",
				},
				body: JSON.stringify({
					filter: {
						property: "Title",
						title: {
							contains: title,
						},
					},
					page_size: 5,
				}),
			},
		)

		const data = await response.json()

		if (!response.ok) {
			console.error("Notion API error:", data)
			return { error: data.message || "notion_error" }
		}

		if (data.results.length === 0) {
			return { found: false }
		}

		// Return first match
		const page = data.results[0]
		const props = page.properties
		const status = props["Status"]?.select?.name || null
		const pageId = page.id

		return { found: true, status, pageId }
	} catch (err) {
		console.error("Fetch error:", err)
		return { error: "network_error" }
	}
}

/* ─── Helper: read settings from storage ───────── */
function getSettings() {
	return new Promise((resolve) => {
		chrome.storage.local.get(
			["notionToken", "databaseId", "defaultPlatform", "defaultLanguage"],
			resolve,
		)
	})
}
