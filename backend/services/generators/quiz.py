import json
import re
import logging
from typing import List, Dict
from ..gemini_client import GeminiClient

logger = logging.getLogger(__name__)

class QuizGenerator:
    def __init__(self, gemini_client: GeminiClient):
        self.gemini = gemini_client

    def generate(self, text: str, n=10) -> List[Dict]:
        if self.gemini.gemini_available:
            try:
                prompt = f"""
                GÉNÈRE {n} questions QCM basées sur ce texte
                FORMAT JSON STRICT:
                {{
                  "quiz": [
                    {{
                      "question": "...",
                      "options": ["A", "B", "C", "D"],
                      "correct_answer": 0,
                      "explanation": "..."
                    }}
                  ]
                }}
                TEXTE:
                {text[:6000]}
                """
                response_text = self.gemini.generate_content(prompt)
                if response_text:
                    data = self._extract_json(response_text)
                    if data and "quiz" in data:
                        return data["quiz"]
            except Exception as e:
                logger.error(f"Gemini quiz generation failed: {e}")

        return self._generate_basic_quiz(text, n)

    def _extract_json(self, text: str):
        try:
            m = re.search(r'\{.*\}', text, re.DOTALL)
            return json.loads(m.group()) if m else None
        except Exception:
            return None

    def _generate_basic_quiz(self, text: str, n=5):
        sentences = [s.strip() for s in text.split('.') if len(s) > 20]
        quiz = []
        for s in sentences[:n]:
            quiz.append({
                "question": f"Que signifie : '{s[:80]}...' ?",
                "options": ["Concept clé", "Détail secondaire", "Exemple", "Autre"],
                "correct_answer": 0,
                "explanation": "Phrase importante du document."
            })
        return quiz
