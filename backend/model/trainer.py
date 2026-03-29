"""
trainer.py — Online Learning (Train on Every Conversation)

CONCEPT:
  Normal LLMs are trained offline on massive datasets.
  Our mini LLM does "online learning" — it fine-tunes itself
  after EVERY user message in real time.

HOW TRAINING WORKS:
  1. Take input tokens: [<START>, "hello", "how", "are"]
  2. Target tokens:     ["hello", "how", "are", <END>]
     (model must predict the NEXT token at each position)
  3. Forward pass → get logits (predicted probabilities)
  4. CrossEntropy loss = how wrong were we?
  5. Backpropagation = compute gradient of loss w.r.t. each weight
  6. Adam optimizer = update weights in direction that reduces loss
  7. Save weights to disk

LOSS:
  High loss (3.0+) = model is confused
  Medium loss (1.5-3.0) = model is learning
  Low loss (<1.0) = model knows this pattern well
"""

import os
import torch
import torch.nn as nn
from .lstm_model import MiniLLM
from .tokenizer import Tokenizer


WEIGHTS_PATH = "backend/weights/model.pt"
META_PATH = "backend/weights/meta.pt"


class Trainer:
    def __init__(self):
        self.tokenizer = Tokenizer()
        self.device = torch.device("cpu")  # runs on CPU — no GPU needed
        self.model = None
        self.optimizer = None
        self.loss_fn = nn.CrossEntropyLoss(ignore_index=0)  # ignore <PAD>
        self.total_steps = 0
        self.loss_history = []
        self._build_or_load()

    # ── Model lifecycle ───────────────────────────────────────────────────────
    def _build_or_load(self):
        vocab_size = max(self.tokenizer.vocab_size(), 50)  # min vocab
        self.model = MiniLLM(vocab_size=vocab_size).to(self.device)
        self.optimizer = torch.optim.Adam(self.model.parameters(), lr=5e-2)

        if os.path.exists(WEIGHTS_PATH):
            try:
                state = torch.load(WEIGHTS_PATH, map_location=self.device)
                # Handle vocab size mismatch (vocab grew)
                saved_vocab = state["embedding.weight"].shape[0]
                if saved_vocab != vocab_size:
                    self.model = MiniLLM(vocab_size=vocab_size).to(self.device)
                    self.optimizer = torch.optim.Adam(self.model.parameters(), lr=1e-3)
                else:
                    self.model.load_state_dict(state)
            except Exception:
                pass  # fresh model if load fails

        if os.path.exists(META_PATH):
            try:
                meta = torch.load(META_PATH, map_location=self.device)
                self.total_steps = meta.get("steps", 0)
                self.loss_history = meta.get("history", [])
            except Exception:
                pass

    def rebuild_with_new_vocab(self):
        """Called when vocabulary grows — recreates model preserving old weights."""
        new_vocab_size = self.tokenizer.vocab_size()
        if self.model.fc.out_features == new_vocab_size:
            return  # no change needed

        old_state = self.model.state_dict()
        new_model = MiniLLM(vocab_size=new_vocab_size).to(self.device)
        new_state = new_model.state_dict()

        # Copy over weights that still fit
        old_emb_size = old_state["embedding.weight"].shape[0]
        copy_size = min(old_emb_size, new_vocab_size)
        new_state["embedding.weight"][:copy_size] = old_state["embedding.weight"][:copy_size]

        old_fc_size = old_state["fc.weight"].shape[0]
        copy_fc = min(old_fc_size, new_vocab_size)
        new_state["fc.weight"][:copy_fc] = old_state["fc.weight"][:copy_fc]
        new_state["fc.bias"][:copy_fc] = old_state["fc.bias"][:copy_fc]

        # Copy LSTM weights unchanged
        for key in new_state:
            if "lstm" in key and key in old_state:
                new_state[key] = old_state[key]

        new_model.load_state_dict(new_state)
        self.model = new_model
        self.optimizer = torch.optim.Adam(self.model.parameters(), lr=5e-2)

    # ── Core Training Step ────────────────────────────────────────────────────
    def train_on_pair(self, user_input, bot_response):
        """
        Train on one (input → response) pair.
        This is called after every chat exchange.
        """
        # 1. Add new words to vocabulary
        prev_size = self.tokenizer.vocab_size()
        self.tokenizer.add_text(user_input)
        self.tokenizer.add_text(bot_response)
        if self.tokenizer.vocab_size() != prev_size:
            self.rebuild_with_new_vocab()

        # 2. Build training sequence: [input tokens + response tokens]
        full_text = user_input + " " + bot_response
        token_ids = self.tokenizer.encode(full_text, add_special=True)

        if len(token_ids) < 2:
            return 0.0

        # 3. Create input/target pairs (predict next token)
        input_ids = torch.tensor([token_ids[:-1]], dtype=torch.long).to(self.device)
        target_ids = torch.tensor([token_ids[1:]], dtype=torch.long).to(self.device)

        # 4. Forward pass
        self.model.train()
        self.optimizer.zero_grad()
        logits, _ = self.model(input_ids)  # (1, seq_len, vocab_size)

        # 5. Compute loss
        logits_flat = logits.view(-1, self.tokenizer.vocab_size())
        targets_flat = target_ids.view(-1)
        loss = self.loss_fn(logits_flat, targets_flat)

        # 6. Backpropagation
        loss.backward()
        torch.nn.utils.clip_grad_norm_(self.model.parameters(), 1.0)  # gradient clipping
        self.optimizer.step()

        # 7. Track progress
        loss_val = round(loss.item(), 4)
        self.total_steps += 1
        self.loss_history.append(loss_val)
        if len(self.loss_history) > 100:
            self.loss_history = self.loss_history[-100:]

        # 8. Save weights
        self.save()
        return loss_val

    # ── Persistence ──────────────────────────────────────────────────────────
    def save(self):
        os.makedirs("backend/weights", exist_ok=True)
        torch.save(self.model.state_dict(), WEIGHTS_PATH)
        torch.save({"steps": self.total_steps, "history": self.loss_history}, META_PATH)

    def get_stats(self):
        return {
            "vocab_size": self.tokenizer.vocab_size(),
            "total_steps": self.total_steps,
            "recent_loss": self.loss_history[-1] if self.loss_history else None,
            "avg_loss": round(sum(self.loss_history[-10:]) / max(len(self.loss_history[-10:]), 1), 4),
            "loss_history": self.loss_history[-20:],
            "model_params": sum(p.numel() for p in self.model.parameters()),
        }
