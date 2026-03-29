"""
tokenizer.py — Custom Word-Level Tokenizer

CONCEPT:
  Tokenization is the FIRST step in any NLP pipeline.
  We split raw text into "tokens" (words), then map each
  token to an integer ID using a vocabulary dictionary.

  Example:
    "hello how are you"
    → ["hello", "how", "are", "you"]
    → [3, 7, 12, 9]

Special tokens:
  <PAD> = 0  → padding (make sequences same length)
  <UNK> = 1  → unknown word (not in vocab)
  <START> = 2 → beginning of sequence
  <END> = 3   → end of sequence
"""

import json
import os
import re


class Tokenizer:
    PAD = "<PAD>"
    UNK = "<UNK>"
    START = "<START>"
    END = "<END>"

    def __init__(self, vocab_path="backend/data/vocab.json"):
        self.vocab_path = vocab_path
        self.word2idx = {
            self.PAD: 0,
            self.UNK: 1,
            self.START: 2,
            self.END: 3,
        }
        self.idx2word = {v: k for k, v in self.word2idx.items()}
        self.load()

    # ── Vocabulary ──────────────────────────────────────────────────────────
    def add_text(self, text):
        """Add all words in text to vocabulary (grows dynamically)."""
        for word in self._split(text):
            if word not in self.word2idx:
                idx = len(self.word2idx)
                self.word2idx[word] = idx
                self.idx2word[idx] = word
        self.save()

    def vocab_size(self):
        return len(self.word2idx)

    # ── Encode / Decode ──────────────────────────────────────────────────────
    def encode(self, text, add_special=True):
        """text → list of integer IDs"""
        tokens = self._split(text)
        ids = [self.word2idx.get(t, self.word2idx[self.UNK]) for t in tokens]
        if add_special:
            ids = [self.word2idx[self.START]] + ids + [self.word2idx[self.END]]
        return ids

    def decode(self, ids):
        """list of integer IDs → text"""
        words = []
        for i in ids:
            word = self.idx2word.get(i, self.UNK)
            if word in (self.PAD, self.START, self.END):
                continue
            words.append(word)
        return " ".join(words)

    def _split(self, text):
        """Simple word tokenizer — lowercase + keep punctuation as own tokens."""
        text = text.lower().strip()
        # Insert spaces around punctuation so "hello!" → ["hello", "!"]
        text = re.sub(r"([?.!,])", r" \1 ", text)
        return text.split()

    # ── Persistence ──────────────────────────────────────────────────────────
    def save(self):
        os.makedirs(os.path.dirname(self.vocab_path), exist_ok=True)
        with open(self.vocab_path, "w") as f:
            json.dump(self.word2idx, f, indent=2)

    def load(self):
        if os.path.exists(self.vocab_path):
            with open(self.vocab_path) as f:
                self.word2idx = json.load(f)
            self.idx2word = {int(v): k for k, v in self.word2idx.items()}
