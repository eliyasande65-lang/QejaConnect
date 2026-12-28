/* QejaConnect AI floating Gemini assistant.
   Exposes window.openAiChat() / window.closeAiChat(). */
(function () {
    "use strict";
    if (window.__qcAiLoaded) return;
    window.__qcAiLoaded = true;

    var API_URL = "https://qeja-backend-azkf.onrender.com/ai/chat";
    var WELCOME = "Hello! I'm QejaConnect AI. I can help with housing, bookings, landlords and using the platform. What would you like to know?";
    var TEMPLATES = [
        "Help me find a house on QejaConnect",
        "How do I book a house?",
        "How can I contact a landlord?",
        "How do rent payments through M-Pesa work?",
        "How do referrals work?",
        "How do I create or manage my account?"
    ];

    var ICON_BOT = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>';
    var ICON_X = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

    var CSS =
        "#qc-ai-button{position:fixed;bottom:20px;right:20px;width:65px;height:65px;border-radius:50%;border:none;cursor:pointer;z-index:9990;background:#1a1535;color:#fff;display:flex;align-items:center;justify-content:center;padding:0;box-shadow:0 5px 20px rgba(0,0,0,.3);transition:transform .15s}" +
        "#qc-ai-button:hover{transform:scale(1.06)}" +
        "#qc-ai-chat{position:fixed;right:20px;bottom:95px;width:370px;height:min(620px,calc(100% - 115px));background:#fff;border-radius:18px;overflow:hidden;display:none;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.3);z-index:9991;font-family:'Segoe UI',system-ui,-apple-system,Roboto,Arial,sans-serif;color:#222}" +
        "#qc-ai-header{background:#1a1535;color:#fff;padding:16px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px}" +
        "#qc-ai-header h3{margin:0;font-size:18px;font-weight:650}" +
        "#qc-close{cursor:pointer;display:flex;align-items:center;justify-content:center;width:30px;height:30px;border:none;background:rgba(255,255,255,.12);border-radius:9px;color:#fff;padding:0;flex-shrink:0}" +
        "#qc-ai-suggestions{padding:13px 13px 11px;background:#fff;border-bottom:1px solid #e8e8ee}" +
        "#qc-ai-suggestions-label{font-size:11px;font-weight:700;color:#777;text-transform:uppercase;letter-spacing:.07em;margin:0 0 9px}" +
        ".qc-prompt-list{display:flex;flex-wrap:wrap;gap:7px}" +
        ".qc-prompt{border:1px solid #dcd9e8;background:#f8f7fc;color:#282044;border-radius:18px;padding:8px 11px;font:inherit;font-size:12px;font-weight:500;line-height:1.3;cursor:pointer;text-align:left;transition:background .15s,border-color .15s}" +
        ".qc-prompt:hover{background:#eeeaf8;border-color:#9a8ebd}" +
        "#qc-ai-messages{flex:1;overflow-y:auto;padding:15px;background:#f8fafc;min-height:0}" +
        ".qc-message{margin-bottom:12px;max-width:88%;padding:12px;border-radius:15px;line-height:1.5;font-size:14px;white-space:pre-line;overflow-wrap:anywhere}" +
        ".qc-user{background:#1a1535;color:#fff;margin-left:auto}" +
        ".qc-ai{background:#fff;border:1px solid #ddd}" +
        ".qc-typing{font-style:italic;color:#666}" +
        ".qc-ai a.qc-link{color:#0b57d0;font-weight:700;text-decoration:underline;word-break:break-all;cursor:pointer}" +
        "#qc-ai-input-area{display:flex;gap:8px;padding:10px;border-top:1px solid #ddd;background:#fff}" +
        "#qc-ai-input{flex:1;min-width:0;border:1px solid #ccc;border-radius:12px;padding:12px;outline:none;font:inherit;font-size:14px}" +
        "#qc-ai-input:focus{border-color:#7565a4;box-shadow:0 0 0 2px rgba(117,101,164,.12)}" +
        "#qc-ai-send{border:none;background:#1a1535;color:#fff;border-radius:12px;padding:12px 17px;cursor:pointer;font:inherit;font-size:14px}" +
        "#qc-ai-send:disabled{opacity:.55;cursor:wait}" +
        "@media(max-width:500px){#qc-ai-chat{width:100%;height:100%;max-height:100%;right:0;bottom:0;border-radius:0}#qc-ai-button{bottom:15px;right:15px}}";

    var chat, input, messages, suggestions, sendButton, busy = false;

    var URL_RE = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
    function fillWithLinks(el, text) {
        var last = 0, m;
        URL_RE.lastIndex = 0;
        while ((m = URL_RE.exec(text)) !== null) {
            var url = m[0], trail = "";
            var t = url.match(/[.,;:!?)\]}]+$/);
            if (t) { trail = t[0]; url = url.slice(0, -trail.length); }
            if (!url) continue;
            if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
            var a = document.createElement("a");
            a.className = "qc-link";
            a.href = /^https?:\/\//i.test(url) ? url : "https://" + url;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = url;
            el.appendChild(a);
            if (trail) el.appendChild(document.createTextNode(trail));
            last = m.index + m[0].length;
            URL_RE.lastIndex = last;
        }
        if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
    }

    function addMessage(text, cls) {
        var div = document.createElement("div");
        div.className = "qc-message " + cls;
        if (/\bqc-ai\b/.test(cls) && !/qc-typing/.test(cls)) fillWithLinks(div, String(text));
        else div.textContent = text;
        messages.appendChild(div);
        messages.scrollTop = messages.scrollHeight;
        return div;
    }

    window.openAiChat = function () {
        if (!chat) return;
        chat.style.display = "flex";
        input.focus();
    };
    window.closeAiChat = function () {
        if (chat) chat.style.display = "none";
    };

    function send(messageOverride) {
        if (busy) return;
        var message = typeof messageOverride === "string" ? messageOverride.trim() : input.value.trim();
        if (!message) return;

        addMessage(message, "qc-user");
        input.value = "";
        suggestions.style.display = "none";
        busy = true;
        sendButton.disabled = true;
        var typing = addMessage("Thinking...", "qc-ai qc-typing");

        fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: message })
        })
        .then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (data) {
                if (!response.ok) {
                    var err = new Error(data.reply || data.message || ("Request failed (" + response.status + ")"));
                    err.userMessage = data.reply || data.message;
                    throw err;
                }
                return data;
            });
        })
        .then(function (data) {
            typing.remove();
            addMessage(data.reply || "I couldn't generate a response. Please try again.", "qc-ai");
        })
        .catch(function (error) {
            typing.remove();
            addMessage(error.userMessage || error.message || "Unable to connect to QejaConnect AI. Please try again.", "qc-ai");
        })
        .finally(function () {
            busy = false;
            sendButton.disabled = false;
            input.focus();
        });
    }

    function build() {
        var style = document.createElement("style");
        style.id = "qc-ai-style";
        style.textContent = CSS;
        document.head.appendChild(style);

        var button = document.createElement("button");
        button.id = "qc-ai-button";
        button.type = "button";
        button.setAttribute("aria-label", "Ask QejaConnect AI");
        button.innerHTML = ICON_BOT;
        button.addEventListener("click", window.openAiChat);

        chat = document.createElement("div");
        chat.id = "qc-ai-chat";
        chat.setAttribute("role", "dialog");
        chat.setAttribute("aria-label", "QejaConnect AI assistant");
        chat.innerHTML =
            '<div id="qc-ai-header"><h3>QejaConnect AI</h3>' +
            '<button type="button" id="qc-close" aria-label="Close assistant">' + ICON_X + '</button></div>' +
            '<div id="qc-ai-suggestions"><p id="qc-ai-suggestions-label">Try asking</p><div class="qc-prompt-list" id="qc-ai-prompt-list"></div></div>' +
            '<div id="qc-ai-messages" aria-live="polite"></div>' +
            '<div id="qc-ai-input-area"><input id="qc-ai-input" placeholder="Ask QejaConnect AI..." autocomplete="off" maxlength="2000">' +
            '<button type="button" id="qc-ai-send">Send</button></div>';

        document.body.appendChild(button);
        document.body.appendChild(chat);

        input = chat.querySelector("#qc-ai-input");
        messages = chat.querySelector("#qc-ai-messages");
        suggestions = chat.querySelector("#qc-ai-suggestions");
        sendButton = chat.querySelector("#qc-ai-send");

        addMessage(WELCOME, "qc-ai");
        var promptList = chat.querySelector("#qc-ai-prompt-list");
        TEMPLATES.forEach(function (prompt) {
            var chip = document.createElement("button");
            chip.type = "button";
            chip.className = "qc-prompt";
            chip.textContent = prompt;
            chip.addEventListener("click", function () { send(prompt); });
            promptList.appendChild(chip);
        });

        chat.querySelector("#qc-close").addEventListener("click", window.closeAiChat);
        sendButton.addEventListener("click", function () { send(); });
        input.addEventListener("keydown", function (e) {
            if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); send(); }
        });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") window.closeAiChat();
        });

        if (/[?&]ai=1(&|$)/.test(location.search)) {
            window.openAiChat();
            try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
        }
    }

    if (document.body) build();
    else document.addEventListener("DOMContentLoaded", build);
})();
