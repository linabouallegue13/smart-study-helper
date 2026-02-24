import logging
from .gemini_client import GeminiClient

logger = logging.getLogger(__name__)

class QAEngine:
    def __init__(self, gemini_client: GeminiClient):
        self.gemini = gemini_client

    async def answer(self, question: str, context: str) -> str:
        if not context:
            return "No document content available."
        
        if self.gemini.gemini_available:
            try:
                prompt = f"""
                DOCUMENT :
                {context[:6000]}

                QUESTION :
                {question}

                Réponds uniquement en utilisant les informations du document.
                """
                response = self.gemini.generate_content(prompt)
                if response:
                    return response
            except Exception as e:
                logger.error(f"Gemini Q&A failed: {e}")

        return self._basic_answer(question, context)

    def _basic_answer(self, question: str, context: str) -> str:
        q = question.lower()
        sentences = [s.strip() for s in context.split('.') if s.strip()]
        matches = [s for s in sentences if any(w in s.lower() for w in q.split())]

        if matches:
            return "D'après le document :\n" + "\n".join(f"- {m}" for m in matches[:3])

        return "Je n'ai rien trouvé dans le document concernant cette question."
