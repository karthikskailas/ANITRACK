/* ═══════════════════════════════════════════════
   settings.js — AniTrack
═══════════════════════════════════════════════ */
;(function () {
	"use strict"

	console.log("[AniTrack] settings.js loaded")

	function $(id) {
		return document.getElementById(id)
	}

	function showMsg(text, type) {
		var el = $("msg")
		el.textContent = text
		el.className = "save-msg visible " + type
		setTimeout(function () {
			el.className = "save-msg"
		}, 5000)
	}

	// ── Load saved values into fields ─────────────
	chrome.storage.local.get(null, function (s) {
		console.log("[AniTrack] storage:", s)
		if (s.notionToken) $("f-token").value = s.notionToken
		if (s.databaseId) $("f-dbid").value = s.databaseId
		if (s.defaultPlatform) $("f-platform").value = s.defaultPlatform
		if (s.defaultLanguage) $("f-lang").value = s.defaultLanguage
		if (s.defaultStatus) $("f-defstatus").value = s.defaultStatus
		if (s.notionTitleProp) $("f-titleprop").value = s.notionTitleProp
		if (s.notionStatusProp) $("f-statusprop").value = s.notionStatusProp
	})

	// ── Token eye toggle ──────────────────────────
	$("btn-eye").onclick = function () {
		var inp = $("f-token")
		inp.type = inp.type === "password" ? "text" : "password"
	}

	// ── Close / Back ──────────────────────────────
	$("btn-close").onclick = function () {
		console.log("[AniTrack] close clicked")
		window.location.replace("popup.html")
	}

	// ── Save ──────────────────────────────────────
	$("btn-save").onclick = function () {
		console.log("[AniTrack] save clicked")

		var token = $("f-token").value.trim()
		var dbid = $("f-dbid").value.trim()
		var platform = $("f-platform").value
		var lang = $("f-lang").value
		var defstatus = $("f-defstatus").value
		var titleprop = $("f-titleprop").value.trim() || "Title"
		var statusprop = $("f-statusprop").value.trim() || "Status"

		// Validate token
		if (!token) {
			showMsg("Token is required", "fail")
			return
		}
		if (!token.startsWith("secret_") && !token.startsWith("ntn_")) {
			showMsg("Token must start with secret_ or ntn_", "fail")
			return
		}

		// Validate DB ID
		var cleanId = dbid.replace(/[-\s]/g, "")
		if (!cleanId) {
			showMsg("Database ID is required", "fail")
			return
		}
		if (cleanId.length !== 32) {
			showMsg(
				"DB ID wrong — got " + cleanId.length + " chars, need 32",
				"fail",
			)
			return
		}

		var data = {
			notionToken: token,
			databaseId: cleanId,
			defaultPlatform: platform,
			defaultLanguage: lang,
			defaultStatus: defstatus,
			notionTitleProp: titleprop,
			notionStatusProp: statusprop,
		}

		console.log("[AniTrack] saving...", { ...data, notionToken: "***" })

		chrome.storage.local.set(data, function () {
			if (chrome.runtime.lastError) {
				console.error(
					"[AniTrack] save error:",
					chrome.runtime.lastError.message,
				)
				showMsg("Error: " + chrome.runtime.lastError.message, "fail")
				return
			}
			console.log("[AniTrack] saved ✅")
			showMsg("Saved!", "ok")
			setTimeout(function () {
				window.location.replace("popup.html")
			}, 600)
		})
	}
})()
