import re
import logging
from ..gemini_client import GeminiClient

logger = logging.getLogger(__name__)

class ContentSummarizer:
    def __init__(self, gemini_client: GeminiClient):
        self.gemini = gemini_client

    def generate(self, text: str) -> str:
        if self.gemini.gemini_available:
            try:
                prompt = f"""
                Résume ce document en Markdown avec cette structure :
                # Titre
                ## Introduction
                ## Concepts Clés
                ## Points Importants
                ## Conclusion
                TEXTE :
                {text[:8000]}
                """
                result = self.gemini.generate_content(prompt)
                if result:
                    return result
            except Exception as e:
                logger.error(f"Gemini summary failed: {e}")
        
        return self._generate_basic_summary(text)

    def _generate_basic_summary(self, text: str) -> str:
        clean = re.sub(r'\s+', ' ', text)
        sentences = clean.split('.')[:6]
        return (
            "# Résumé du Document\n\n"
            "## Points Principaux\n"
            + "\n".join(f"- {s.strip()}" for s in sentences if s.strip())
        )
