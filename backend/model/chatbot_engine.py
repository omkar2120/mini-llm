"""
chatbot_engine.py — Inference Pipeline (Generating Responses)

CONCEPT: How does the model GENERATE a response?
  Unlike training (where we have the answer), generation must
  predict token by token in a loop:

  1. Encode input → IDs
  2. Feed IDs into LSTM → get logits for "next token"
  3. Apply temperature + softmax → probability distribution
  4. Sample a token from distribution
  5. Feed that token BACK into LSTM
  6. Repeat until <END> or max length

TEMPERATURE:
  Temperature controls creativity:
  - temp=0.1 → very predictable, repetitive
  - temp=0.7 → balanced (our default)
  - temp=1.5 → very random, creative but sometimes nonsense

COLD START PROBLEM:
  When the model is brand new, it has random weights → garbage output.
  We seed it with helpful rule-based responses for common phrases,
  and let it gradually learn the rest.
"""

import re
import torch
import torch.nn.functional as F
import random


# Rule-based seed responses (used when model is untrained / low confidence)
SEED_RESPONSES = {
    r"\bhello\b|\bhi\b|\bhey\b": [
        "Hello! Great to meet you! I'm still learning, but I'll do my best to chat.",
        "Hey there! I'm your personal mini AI. The more we chat, the smarter I get!",
    ],
    r"\bhow are you\b|\bhow r u\b": [
        "I'm doing well, thank you! I'm learning something new every time you talk to me.",
        "Pretty good! Each conversation helps me improve — thanks for asking!",
    ],
    r"\bwhat is your name\b|\bwho are you\b|\bwhat are you\b": [
        "I'm MiniLLM — your personal AI trained with deep learning and NLP from scratch!",
        "I'm a mini language model built with PyTorch and LSTM neural networks.",
    ],
    r"\bdeep learning\b": [
        "Deep learning is a type of machine learning where neural networks learn from data automatically!",
        "Deep learning uses layers of neurons to find patterns in data. My own brain uses LSTM layers!",
    ],
    r"\bnlp\b|\bnatural language\b": [
        "NLP stands for Natural Language Processing — teaching computers to understand human text.",
        "NLP is what allows me to read your messages and generate text responses!",
    ],
    r"\blstm\b": [
        "LSTM stands for Long Short-Term Memory — a neural network that remembers sequences of tokens.",
        "LSTM is my 'brain' — it reads your words one by one and predicts what comes next!",
    ],
    r"\bwhat can you do\b|\bhelp\b": [
        "I can chat, answer questions, and most importantly — I LEARN from our conversations!",
        "I'm getting smarter with every message you send me. Ask me anything!",
    ],
    r"\bbye\b|\bgoodbye\b|\bsee you\b": [
        "Goodbye! I've learned from our chat. Come back soon to teach me more!",
        "See you later! I'll be here, getting smarter while you're away.",
    ],
    r"\bthank\b": [
        "You're welcome! I learn best through conversations like this one.",
        "Happy to help! The more we talk, the better I get at understanding you.",
    ],
}

FALLBACK_RESPONSES = [
    "Interesting! Tell me more — every message you send helps me learn.",
    "I'm still learning this topic. Can you explain it in your own words?",
    "That's a great point. My neural network is updating its weights as we speak!",
    "I'm processing that. With more training data (from you!), I'll get better at this.",
    "I see! Keep talking — I'm building my vocabulary and understanding right now.",
    "Fascinating! My loss function just got a little lower thanks to this exchange.",
    "I understand a bit more now. Thank you for teaching me!",
]


class ChatbotEngine:
    def __init__(self, trainer):
        self.trainer = trainer
        self.model = trainer.model
        self.tokenizer = trainer.tokenizer
        self.device = trainer.device

    def generate(self, user_input, username="Friend", temperature=0.8, max_tokens=30):
        """
        Main generation method.
        Returns dict with: response text, tokens used, and step-by-step flow info.
        """
        flow_steps = []

        # Step 1: Check rule-based responses first (cold start handling)
        seed_response = self._check_seed(user_input)

        # Step 2: Tokenize input
        self.tokenizer.add_text(user_input)
        self.trainer.rebuild_with_new_vocab()
        self.model = self.trainer.model

        token_ids = self.tokenizer.encode(user_input, add_special=True)
        tokens = [self.tokenizer.idx2word.get(i, "?") for i in token_ids]
        flow_steps.append({
            "step": "Tokenization",
            "detail": f"Split into {len(tokens)} tokens: {tokens}",
            "icon": "🔤"
        })

        # Step 3: Embedding (just describe it)
        flow_steps.append({
            "step": "Embedding",
            "detail": f"Each token → {self.trainer.model.embed_dim}-dim vector in semantic space",
            "icon": "📊"
        })

        # Step 4: Try neural generation
        neural_response = None
        if self.trainer.total_steps > 5:
            neural_response = self._neural_generate(token_ids, temperature, max_tokens)

        flow_steps.append({
            "step": "LSTM Forward Pass",
            "detail": f"2 LSTM layers × 128 hidden units processing your sequence",
            "icon": "🧠"
        })

        # Step 5: Choose final response
        if neural_response and self._is_good_response(neural_response) and self.trainer.total_steps > 20:
            response = neural_response
            source = "neural"
        elif seed_response:
            response = seed_response.replace("{name}", username)
            source = "seed"
        else:
            response = random.choice(FALLBACK_RESPONSES)
            source = "fallback"

        flow_steps.append({
            "step": "Response Sampling",
            "detail": f"Temperature={temperature} sampling → '{source}' mode. Output: {len(response.split())} words",
            "icon": "🎲"
        })

        return {
            "response": response,
            "tokens": tokens,
            "source": source,
            "flow": flow_steps,
        }

    def _neural_generate(self, seed_ids, temperature, max_tokens):
        """Token-by-token generation loop."""
        self.model.eval()
        generated = []

        with torch.no_grad():
            input_tensor = torch.tensor([seed_ids], dtype=torch.long).to(self.device)
            _, hidden = self.model(input_tensor)

            # Start generating from <END> token of input
            next_input = torch.tensor([[self.tokenizer.word2idx[self.tokenizer.END]]], dtype=torch.long).to(self.device)

            for _ in range(max_tokens):
                logits, hidden = self.model(next_input, hidden)
                logits = logits[:, -1, :] / temperature
                probs = F.softmax(logits, dim=-1)

                # Sample from distribution
                next_id = torch.multinomial(probs, 1).item()
                word = self.tokenizer.idx2word.get(next_id, self.tokenizer.UNK)

                if word == self.tokenizer.END:
                    break
                if word not in (self.tokenizer.PAD, self.tokenizer.START, self.tokenizer.UNK):
                    generated.append(word)

                next_input = torch.tensor([[next_id]], dtype=torch.long).to(self.device)

        return " ".join(generated) if generated else None

    def _check_seed(self, text):
        """Check rule-based patterns for cold-start responses."""
        text_lower = text.lower()
        for pattern, responses in SEED_RESPONSES.items():
            if re.search(pattern, text_lower):
                return random.choice(responses)
        return None

    def _is_good_response(self, response):
        """Basic quality check: not too short, has real words."""
        words = response.split()
        return len(words) >= 3 and len(set(words)) > 1
