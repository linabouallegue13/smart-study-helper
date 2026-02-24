import json
import re
import logging
from typing import List, Dict
from ..gemini_client import GeminiClient

logger = logging.getLogger(__name__)

class FlashcardGenerator:
    def __init__(self, gemini_client: GeminiClient):
        self.gemini = gemini_client

    def generate(self, text: str, n=15) -> List[Dict]:
        if self.gemini.gemini_available:
            try:
                prompt = f"""
                GÉNÈRE {n} flashcards.
                FORMAT JSON:
                {{
                  "flashcards": [
                    {{ "front": "...", "back": "...", "category": "..." }}
                  ]
                }}
                TEXTE:
                {text[:6000]}
                """
                response_text = self.gemini.generate_content(prompt)
                if response_text:
                    data = self._extract_json(response_text)
                    if data and "flashcards" in data:
                        return data["flashcards"]
            except Exception as e:
                logger.error(f"Gemini flashcards generation failed: {e}")

        return self._generate_basic_flashcards(text, n)

    def _extract_json(self, text: str):
        try:
            m = re.search(r'\{.*\}', text, re.DOTALL)
            return json.loads(m.group()) if m else None
        except Exception:
            return None

    def _generate_basic_flashcards(self, text: str, n=10):
        sents = [s.strip() for s in text.split('.') if len(s) > 30]
        cards = []
        for s in sents[:n]:
            cards.append({
                "front": f"Définir : {s[:40]}...",
                "back": s,
                "category": "Concept"
            })
        return cards
