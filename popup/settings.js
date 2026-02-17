document.addEventListener("DOMContentLoaded", () => {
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

	// Toggle Password
	document.getElementById("btn-eye").onclick = () => {
		const inp = document.getElementById("f-token")
		inp.type = inp.type === "password" ? "text" : "password"
	}

	// Close / Discard
	function closeSettings() {
		window.location.href = "popup.html"
	}
	const btnClose = document.getElementById("btn-close")
	if (btnClose) btnClose.onclick = closeSettings
	
	const btnDiscard = document.getElementById("btn-discard")
	if (btnDiscard) btnDiscard.onclick = closeSettings

	// Save
	document.getElementById("btn-save").onclick = () => {
		const token = document.getElementById("f-token").value.trim()
		const dbid = document.getElementById("f-dbid").value.trim()

		if (!token) return showMsg("Token required", "fail")
		if (!token.startsWith("secret_") && !token.startsWith("ntn_")) {
			return showMsg("Token must start with secret_ or ntn_", "fail")
		}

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
			showMsg("Settings Saved!", "ok")
			// Redirect back to main popup after short delay
			setTimeout(() => {
				window.location.href = "popup.html"
			}, 800)
		})
	}

	function showMsg(text, type) {
		const el = document.getElementById("msg")
		el.textContent = text
		el.className = "status-toast visible " + type
		
		setTimeout(() => {
			el.classList.remove("visible")
		}, 3000)
	}
})

