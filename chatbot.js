/* ============================================================
   chatbot.js — GoGrocer AI Chatbot
   ============================================================
   Communicates with /api/chat (Vercel serverless function).
   The function calls Google Gemini. GEMINI_API_KEY lives only
   in Vercel environment variables — never sent to the browser.
============================================================ */

(function () {
    "use strict";

    /* ── Config ─────────────────────────────────────────────── */
    var PROXY_ENDPOINT = "/api/chat";   /* relative — works on any host:port */
    var WELCOME_MSG    =
        "Hi! I'm the GoGrocer AI Assistant 🛒\n" +
        "I can help you find products, answer questions about " +
        "our grocery categories, explain how to scan barcodes, " +
        "and guide you through checkout.\n" +
        "How can I help you today?";

    /* ── State ──────────────────────────────────────────────── */
    var isSending  = false;
    var isOpen     = false;
    /* Conversation history sent to /api/chat so Gemini has context */
    var history    = [];

    /* ── DOM refs (populated after DOMContentLoaded) ──────── */
    var chatBtn, chatWindow, chatClose, chatMessages, chatInput, chatSend;

    /* ── Helpers ────────────────────────────────────────────── */

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    /* ── Chat window open / close ───────────────────────────── */
    function openChat() {
        isOpen = true;
        chatWindow.classList.add("gg-chat-open");
        chatBtn.setAttribute("aria-expanded", "true");
        chatInput.focus();
    }

    function closeChat() {
        isOpen = false;
        chatWindow.classList.remove("gg-chat-open");
        chatBtn.setAttribute("aria-expanded", "false");
    }

    function toggleChat() {
        if (isOpen) { closeChat(); } else { openChat(); }
    }

    /* ── Add bubbles ────────────────────────────────────────── */
    function addBubble(text, role) {
        /* role: "user" | "ai" | "error" */
        var div = document.createElement("div");
        div.className = "gg-bubble gg-bubble--" + role;
        div.textContent = text;         /* textContent is XSS-safe */
        chatMessages.appendChild(div);
        scrollToBottom();
        return div;
    }

    function addTypingIndicator() {
        var div = document.createElement("div");
        div.className = "gg-bubble gg-bubble--typing";
        div.id = "gg-typing";
        div.innerHTML =
            '<div class="gg-typing-dots">' +
            "<span></span><span></span><span></span>" +
            "</div>";
        chatMessages.appendChild(div);
        scrollToBottom();
        return div;
    }

    function removeTypingIndicator() {
        var el = document.getElementById("gg-typing");
        if (el) el.parentNode.removeChild(el);
    }

    /* ── Send a message ─────────────────────────────────────── */
    function sendMessage() {
        var message = chatInput.value.trim();
        if (!message || isSending) return;

        /* Show user bubble */
        addBubble(message, "user");
        chatInput.value = "";
        autoResizeTextarea();

        /* Lock UI while waiting */
        isSending = true;
        chatSend.disabled = true;
        chatInput.disabled = true;

        /* Show typing dots */
        addTypingIndicator();

        /* POST to /api/chat (Vercel serverless function) */
        fetch(PROXY_ENDPOINT, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({
                message: message,
                history: history.slice()
            })
        })
        .then(function (response) {
            return response.json().then(function (data) {
                return { ok: response.ok, data: data };
            });
        })
        .then(function (result) {
            removeTypingIndicator();

            if (result.ok && result.data.reply) {
                history.push({ role: "user", text: message });
                history.push({ role: "ai",   text: result.data.reply });
                if (history.length > 40) { history = history.slice(-40); }
                addBubble(result.data.reply, "ai");
            } else {
                var errMsg = (result.data && result.data.error)
                    ? result.data.error
                    : "Sorry, I received an unexpected response. Please try again.";
                addBubble(errMsg, "error");
            }
        })
        .catch(function (err) {
            removeTypingIndicator();
            console.error("[GoGrocer chatbot] fetch error:", err);
            addBubble(
                    "Could not reach the AI assistant. " +
                "Please check your internet connection and try again.",
                "error"
            );
        })
        .finally(function () {
            isSending = false;
            chatSend.disabled = false;
            chatInput.disabled = false;
            chatInput.focus();
        });
    }

    /* ── Auto-resize textarea as user types ─────────────────── */
    function autoResizeTextarea() {
        chatInput.style.height = "auto";
        chatInput.style.height = Math.min(chatInput.scrollHeight, 110) + "px";
    }

    /* ── Keyboard shortcut: Enter to send, Shift+Enter new line */
    function handleInputKeydown(e) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }

    /* ── Build the chat widget HTML ─────────────────────────── */
    function buildWidget() {
        /* Floating button */
        var btn = document.createElement("button");
        btn.id = "gg-chat-btn";
        btn.type = "button";
        btn.setAttribute("aria-label", "Open AI chat");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-controls", "gg-chat-window");
        btn.innerHTML =
            '<span class="gg-chat-icon" aria-hidden="true">💬</span>' +
            '<span>Chat with AI</span>' +
            '<span id="gg-chat-badge"></span>';
        document.body.appendChild(btn);

        /* Chat window */
        var win = document.createElement("div");
        win.id = "gg-chat-window";
        win.setAttribute("role", "dialog");
        win.setAttribute("aria-label", "GoGrocer AI Assistant");
        win.innerHTML =
            /* Header */
            '<div class="gg-chat-header">' +
                '<span class="gg-chat-header-icon" aria-hidden="true">🤖</span>' +
                '<div class="gg-chat-header-text">' +
                    '<span class="gg-chat-title">GoGrocer AI Assistant</span>' +
                    '<span class="gg-chat-subtitle">Powered by Gemini · Ask me anything</span>' +
                '</div>' +
                '<button id="gg-chat-close" type="button" aria-label="Close chat">✕</button>' +
            '</div>' +
            /* Messages */
            '<div id="gg-chat-messages" role="log" aria-live="polite" aria-label="Chat messages"></div>' +
            /* Input row */
            '<div class="gg-chat-footer">' +
                '<textarea id="gg-chat-input" rows="1"' +
                    ' placeholder="Ask about products, scanning, checkout…"' +
                    ' aria-label="Type your message"></textarea>' +
                '<button id="gg-chat-send" type="button" aria-label="Send message">➤</button>' +
            '</div>';
        document.body.appendChild(win);

        /* Cache refs */
        chatBtn      = btn;
        chatWindow   = win;
        chatClose    = document.getElementById("gg-chat-close");
        chatMessages = document.getElementById("gg-chat-messages");
        chatInput    = document.getElementById("gg-chat-input");
        chatSend     = document.getElementById("gg-chat-send");
    }

    /* ── Wire up events ─────────────────────────────────────── */
    function attachEvents() {
        chatBtn.addEventListener("click", toggleChat);
        chatClose.addEventListener("click", closeChat);
        chatSend.addEventListener("click", sendMessage);
        chatInput.addEventListener("keydown", handleInputKeydown);
        chatInput.addEventListener("input", autoResizeTextarea);

        /* Close on Escape key */
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && isOpen) closeChat();
        });

        /* Close when clicking outside the window and button */
        document.addEventListener("click", function (e) {
            if (!isOpen) return;
            if (!chatWindow.contains(e.target) && e.target !== chatBtn &&
                !chatBtn.contains(e.target)) {
                closeChat();
            }
        });
    }

    /* ── Init ───────────────────────────────────────────────── */
    function init() {
        buildWidget();
        attachEvents();
        /* Show the welcome message */
        addBubble(WELCOME_MSG, "ai");
    }

    /* Run after DOM is ready */
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

}());
