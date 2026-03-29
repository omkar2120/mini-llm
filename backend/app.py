"""
app.py — Flask REST API Server

Routes:
  POST /api/login       → create/load user session
  POST /api/chat        → send message, get response, trigger learning
  GET  /api/stats       → model stats (vocab, loss, params)
  GET  /api/history     → conversation history for logged-in user
  POST /api/clear       → clear a user's history
"""

import os
import json
import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS

from model.trainer import Trainer
from model.chatbot_engine import ChatbotEngine

app = Flask(__name__)
CORS(app)  # Allow Next.js frontend (different port) to call this API

# ── Globals (loaded once at startup) ─────────────────────────────────────────
trainer = Trainer()
engine = ChatbotEngine(trainer)

USERS_PATH = "backend/data/users.json"
CONV_PATH = "backend/data/conversations.json"


# ── Helpers ───────────────────────────────────────────────────────────────────
def load_json(path, default):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path):
        with open(path) as f:
            try:
                return json.load(f)
            except ValueError:
                return default
    return default


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=2)


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/api/login", methods=["POST"])
def login():
    """Create or load a user by name."""
    body = request.get_json()
    name = (body.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Name is required"}), 400

    users = load_json(USERS_PATH, {})
    key = name.lower()

    if key not in users:
        users[key] = {
            "name": name,
            "created_at": datetime.datetime.utcnow().isoformat(),
            "chat_count": 0,
        }
        is_new = True
    else:
        users[key]["chat_count"] = users[key].get("chat_count", 0)
        is_new = False

    save_json(USERS_PATH, users)

    return jsonify({
        "name": name,
        "is_new": is_new,
        "chat_count": users[key]["chat_count"],
        "greeting": f"Welcome back, {name}! 🤖" if not is_new else f"Nice to meet you, {name}! 🤖 I'll learn from our conversations.",
    })


@app.route("/api/chat", methods=["POST"])
def chat():
    """Process a message: generate response + trigger online learning."""
    body = request.get_json()
    user_input = (body.get("message") or "").strip()
    username = (body.get("username") or "Friend").strip()
    temperature = float(body.get("temperature", 0.8))

    if not user_input:
        return jsonify({"error": "Message is required"}), 400

    # 1. Generate response
    result = engine.generate(user_input, username=username, temperature=temperature)
    response = result["response"]

    # 2. Online learning — train on this exchange
    loss = trainer.train_on_pair(user_input, response)
    engine.model = trainer.model  # refresh engine model reference

    # 3. Add learning step to flow
    result["flow"].append({
        "step": "Online Learning",
        "detail": f"Backpropagation complete. Loss: {loss:.4f} | Step #{trainer.total_steps}",
        "icon": "📈"
    })

    # 4. Save conversation
    convs = load_json(CONV_PATH, {})
    key = username.lower()
    if key not in convs:
        convs[key] = []
    convs[key].append({
        "role": "user",
        "text": user_input,
        "ts": datetime.datetime.utcnow().isoformat(),
    })
    convs[key].append({
        "role": "bot",
        "text": response,
        "loss": loss,
        "source": result["source"],
        "ts": datetime.datetime.utcnow().isoformat(),
    })
    # keep last 200 messages per user
    convs[key] = convs[key][-200:]
    save_json(CONV_PATH, convs)

    # 5. Update user chat count
    users = load_json(USERS_PATH, {})
    if key in users:
        users[key]["chat_count"] = users[key].get("chat_count", 0) + 1
        save_json(USERS_PATH, users)

    return jsonify({
        "response": response,
        "tokens": result["tokens"],
        "flow": result["flow"],
        "loss": loss,
        "source": result["source"],
        "stats": trainer.get_stats(),
    })


@app.route("/api/stats", methods=["GET"])
def stats():
    """Return current model statistics."""
    return jsonify(trainer.get_stats())


@app.route("/api/history", methods=["GET"])
def history():
    """Return conversation history for a user."""
    username = (request.args.get("username") or "").strip().lower()
    if not username:
        return jsonify({"error": "username required"}), 400
    convs = load_json(CONV_PATH, {})
    return jsonify({"history": convs.get(username, [])})


@app.route("/api/clear", methods=["POST"])
def clear_history():
    """Clear conversation history for a user."""
    body = request.get_json()
    username = (body.get("username") or "").strip().lower()
    convs = load_json(CONV_PATH, {})
    convs[username] = []
    save_json(CONV_PATH, convs)
    return jsonify({"ok": True})


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model": "MiniLLM-LSTM"})


# ── Start ─────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("🤖 MiniLLM Backend starting...")
    print(f"   Vocab size: {trainer.tokenizer.vocab_size()}")
    print(f"   Training steps: {trainer.total_steps}")
    print(f"   Model params: {sum(p.numel() for p in trainer.model.parameters()):,}")
    app.run(host="0.0.0.0", port=8000, debug=True)
