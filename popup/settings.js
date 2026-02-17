/* ═══════════════════════════════════════════════
   settings.js — AniTrack
═══════════════════════════════════════════════ */

document.addEventListener("DOMContentLoaded", () => {
	// 1. Load existing settings
	chrome.storage.local.get(null, (s) => {
		if (s.notionToken)
			document.getElementById("f-token").value = s.notionToken
		if (s.databaseId) document.getElementById("f-dbid").value = s.databaseId
		if (s.defaultPlatform)
			document.getElementById("f-platform").value = s.defaultPlatform
		if (s.defaultLanguage)
			document.getElementById("f-lang").value = s.defaultLanguage
		if (s.defaultStatus)
			document.getElementById("f-defstatus").value = s.defaultStatus
	})

	// 2. Toggle Token Visibility
	document.getElementById("btn-eye").onclick = () => {
		const inp = document.getElementById("f-token")
		inp.type = inp.type === "password" ? "text" : "password"
	}

	// 3. Save Logic
	document.getElementById("btn-save").onclick = () => {
		const token = document.getElementById("f-token").value.trim()
		const dbid = document.getElementById("f-dbid").value.trim()

		// Validation
		if (!token) return showMsg("Token required", "fail")
		if (!token.startsWith("secret_") && !token.startsWith("ntn_")) {
			return showMsg("Token must start with secret_ or ntn_", "fail")
		}

		// Clean DB ID (remove dashes)
		const cleanId = dbid.replace(/[-\s]/g, "")
		if (cleanId.length !== 32) {
			return showMsg(
				`ID must be 32 chars (got ${cleanId.length})`,
				"fail",
			)
		}

		const data = {
			notionToken: token,
			databaseId: cleanId,
			defaultPlatform: document.getElementById("f-platform").value,
			defaultLanguage: document.getElementById("f-lang").value,
			defaultStatus: document.getElementById("f-defstatus").value,
		}

		chrome.storage.local.set(data, () => {
			showMsg("Saved!", "ok")
			// Redirect back to main popup after short delay
			setTimeout(() => {
				window.location.href = "popup.html"
			}, 600)
		})
	}

	function showMsg(text, type) {
		const el = document.getElementById("msg")
		el.textContent = text
		el.className = "save-msg visible " + type
	}
})
