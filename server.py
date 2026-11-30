"""
server.py — GoGrocer Local Chatbot Proxy
=========================================
Runs on http://localhost:5001

Responsibilities:
  1. Serve all static files (HTML, CSS, JS, images) so one address works.
  2. Accept POST /api/chat from the frontend.
  3. Forward to Langflow with the API key from .env (never sent to browser).
  4. Return the AI response as JSON.

Usage:
  python3 server.py
"""

import os, json, uuid
import requests
from flask import Flask, request, jsonify, send_from_directory
from dotenv import load_dotenv

# ── Load .env ─────────────────────────────────────────────────────────
load_dotenv()

# Strip accidental whitespace from every env value
LANGFLOW_API_URL = (
    os.getenv("LANGFLOW_API_URL", "")
    or os.getenv("LANGFLOW_URL",   "")   # backwards-compat alias
).strip() or "http://localhost:7860/api/v1/run/37b0468d-c42e-40a0-9244-593ea8dc0be8"

LANGFLOW_API_KEY = os.getenv("LANGFLOW_API_KEY", "").strip()
PROXY_PORT       = int(os.getenv("PROXY_PORT", 5001))

# ── Flask app ──────────────────────────────────────────────────────────
app = Flask(__name__, static_folder=".", static_url_path="")


# ── Static file serving ────────────────────────────────────────────────
@app.route("/")
def root():
    return send_from_directory(".", "index.html")

@app.route("/<path:filename>")
def serve_file(filename):
    return send_from_directory(".", filename)


# ── Chat proxy ─────────────────────────────────────────────────────────
@app.route("/api/chat", methods=["POST"])
def chat():
    """
    Expected body:   { "message": "...", "session_id": "..." }
    Returns:         { "reply": "..." }
    Error:           { "error": "..." }
    """
    # ── Guard: API key must be configured ────────────────────────────
    if not LANGFLOW_API_KEY:
        print("[GoGrocer proxy] LANGFLOW_API_KEY is not set in .env")
        return jsonify({
            "error": (
                "The AI assistant is not configured yet. "
                "Please add your LANGFLOW_API_KEY to the .env file "
                "and restart server.py."
            )
        }), 503

    # ── Parse request ─────────────────────────────────────────────────
    data       = request.get_json(silent=True) or {}
    message    = str(data.get("message",    "")).strip()
    session_id = str(data.get("session_id", str(uuid.uuid4())))

    if not message:
        return jsonify({"error": "Message cannot be empty."}), 400

    # ── Langflow payload ──────────────────────────────────────────────
    payload = {
        "output_type": "chat",
        "input_type":  "chat",
        "input_value": message,
        "session_id":  session_id,
    }

    # ── Headers — Langflow uses x-api-key (NOT Authorization: Bearer) ─
    headers = {
        "Content-Type": "application/json",
        "x-api-key":    LANGFLOW_API_KEY,
    }

    # ── Forward to Langflow ───────────────────────────────────────────
    print(f"[GoGrocer proxy] → Langflow  session={session_id[:12]}…  "
          f"msg={message[:60]!r}")

    try:
        resp = requests.post(
            LANGFLOW_API_URL,
            json=payload,
            headers=headers,
            timeout=60,
        )
        resp.raise_for_status()

    except requests.exceptions.ConnectionError:
        print("[GoGrocer proxy] ✗ Connection refused — is Langflow running?")
        return jsonify({
            "error": (
                "Cannot reach Langflow. "
                "Make sure Langflow Desktop is running on port 7860."
            )
        }), 503

    except requests.exceptions.Timeout:
        print("[GoGrocer proxy] ✗ Langflow request timed out.")
        return jsonify({"error": "Langflow timed out. Please try again."}), 504

    except requests.exceptions.HTTPError as exc:
        status = exc.response.status_code
        # Map each status code to a helpful message
        messages = {
            401: (
                "Authentication failed (401). "
                "Check that your LANGFLOW_API_KEY in .env is correct."
            ),
            403: (
                "Access forbidden (403). "
                "Your LANGFLOW_API_KEY may be invalid or expired. "
                "Generate a new key in Langflow Desktop → Settings → API Keys."
            ),
            404: (
                "Langflow flow not found (404). "
                "Verify the flow ID in LANGFLOW_API_URL matches your workflow."
            ),
            422: (
                "Invalid request (422). "
                "The message payload was rejected by Langflow. "
                "Check the terminal for details."
            ),
            500: (
                "Langflow internal error (500). "
                "Check the Langflow Desktop logs for details."
            ),
        }
        friendly = messages.get(
            status,
            f"Langflow returned an unexpected error ({status})."
        )
        # Log the HTTP status (safe — no key printed)
        print(f"[GoGrocer proxy] ✗ Langflow HTTP {status}")
        try:
            detail = exc.response.text[:300]
            print(f"[GoGrocer proxy]   body: {detail}")
        except Exception:
            pass
        return jsonify({"error": friendly}), 502

    # ── Extract AI reply ──────────────────────────────────────────────
    # Langflow v1 response shape:
    # {
    #   "outputs": [{
    #     "outputs": [{
    #       "results": {
    #         "message": { "text": "…" }
    #       }
    #     }]
    #   }]
    # }
    try:
        body  = resp.json()
        reply = body["outputs"][0]["outputs"][0]["results"]["message"]["text"]
    except (KeyError, IndexError, TypeError, ValueError):
        try:
            # Alternative path used by some Langflow versions
            reply = body["outputs"][0]["outputs"][0]["messages"][0]["message"]
        except Exception:
            reply = None

    if not reply:
        # Safe debug dump — no credentials in this output
        print("[GoGrocer proxy] ✗ Unexpected Langflow response structure:")
        print(json.dumps(body, indent=2, ensure_ascii=False)[:1000])
        return jsonify({
            "error": (
                "Received an unexpected response from Langflow. "
                "Check the terminal for the raw response."
            )
        }), 500

    print(f"[GoGrocer proxy] ✓ reply ({len(reply)} chars)")
    return jsonify({"reply": reply})


# ── Main ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    key_status = "✓ set" if LANGFLOW_API_KEY else "✗ MISSING — add to .env"
    print(f"""
╔════════════════════════════════════════════════════╗
║         GoGrocer Local Chatbot Proxy               ║
╠════════════════════════════════════════════════════╣
║  Website  : http://localhost:{PROXY_PORT:<5}                  ║
║  Chat API : http://localhost:{PROXY_PORT:<5}/api/chat          ║
║  Langflow : {LANGFLOW_API_URL[:43]:<43} ║
║  API key  : {key_status:<43} ║
╚════════════════════════════════════════════════════╝
Press Ctrl+C to stop.
""")
    app.run(host="0.0.0.0", port=PROXY_PORT, debug=False)
