"""
lstm_model.py — The Neural Network Brain

CONCEPT — What is an LSTM?
  LSTM (Long Short-Term Memory) is a type of Recurrent Neural Network (RNN).
  It reads a sequence one token at a time and keeps a "memory" (hidden state)
  that carries information forward.

ARCHITECTURE:
  Input tokens (IDs)
       │
  ┌────▼────────┐
  │  Embedding  │  word ID → 64-dim dense vector
  └────┬────────┘
       │ (seq_len × embed_dim)
  ┌────▼────────┐
  │   LSTM x2   │  2 stacked LSTM layers, 128 hidden units
  └────┬────────┘
       │ (seq_len × hidden_dim)
  ┌────▼────────┐
  │   Dropout   │  randomly zeroes 30% of neurons → prevents overfitting
  └────┬────────┘
       │
  ┌────▼────────┐
  │   Linear    │  128 → vocab_size (one score per word)
  └────┬────────┘
       │
  ┌────▼────────┐
  │   Softmax   │  scores → probabilities (during inference)
  └─────────────┘

TRAINING (Backpropagation):
  Loss = CrossEntropy(predicted_word, actual_next_word)
  Optimizer (Adam) adjusts all weights to reduce loss.
"""

import torch
import torch.nn as nn


class MiniLLM(nn.Module):
    def __init__(self, vocab_size, embed_dim=64, hidden_dim=128, num_layers=2, dropout=0.3):
        super().__init__()
        self.embed_dim = embed_dim
        self.hidden_dim = hidden_dim
        self.num_layers = num_layers

        # Layer 1: Embedding — turns token ID into a dense vector
        self.embedding = nn.Embedding(vocab_size, embed_dim, padding_idx=0)

        # Layer 2: LSTM — the sequence memory
        self.lstm = nn.LSTM(
            input_size=embed_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,       # input shape: (batch, seq_len, embed_dim)
            dropout=dropout if num_layers > 1 else 0,
        )

        # Layer 3: Dropout — regularization to prevent memorization
        self.dropout = nn.Dropout(dropout)

        # Layer 4: Linear — project hidden state to vocabulary scores
        self.fc = nn.Linear(hidden_dim, vocab_size)

    def forward(self, x, hidden=None):
        """
        Forward pass:
          x: (batch, seq_len) — token IDs
          returns: logits (batch, seq_len, vocab_size), new hidden state
        """
        # Embed tokens → (batch, seq_len, embed_dim)
        embedded = self.dropout(self.embedding(x))

        # LSTM forward → output: (batch, seq_len, hidden_dim)
        output, hidden = self.lstm(embedded, hidden)

        # Project to vocabulary → (batch, seq_len, vocab_size)
        logits = self.fc(self.dropout(output))
        return logits, hidden

    def init_hidden(self, batch_size=1):
        """Initialize zero hidden state."""
        device = next(self.parameters()).device
        h = torch.zeros(self.num_layers, batch_size, self.hidden_dim).to(device)
        c = torch.zeros(self.num_layers, batch_size, self.hidden_dim).to(device)
        return (h, c)
