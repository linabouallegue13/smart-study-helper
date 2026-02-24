import logging
from .gemini_client import GeminiClient
from .extractors import TextExtractor
from .generators.summarizer import ContentSummarizer
from .generators.quiz import QuizGenerator
from .generators.flashcards import FlashcardGenerator
from .qa_engine import QAEngine

logger = logging.getLogger(__name__)

class DocumentProcessor:
    def __init__(self):
        self.gemini = GeminiClient()
        self.extractor = TextExtractor()
        self.summarizer = ContentSummarizer(self.gemini)
        self.quiz_gen = QuizGenerator(self.gemini)
        self.flash_gen = FlashcardGenerator(self.gemini)
        self.qa = QAEngine(self.gemini)
        
        # Backward compatibility properties
        self.last_extracted_text = ""
        self.supported_formats = self.extractor.supported_formats
        self.gemini_available = self.gemini.gemini_available

    def process_file_to_text(self, file_path: str, ext: str) -> str:
        text = self.extractor.process_file(file_path, ext)
        self.last_extracted_text = text
        return text

    def generate_summary(self, text: str) -> str:
        return self.summarizer.generate(text)

    def generate_quiz(self, text: str, n=10):
        return self.quiz_gen.generate(text, n)

    def generate_flashcards(self, text: str, n=15):
        return self.flash_gen.generate(text, n)

    async def answer_question(self, question: str) -> str:
        return await self.qa.answer(question, self.last_extracted_text)

# Global instance for dependency injection
document_processor = DocumentProcessor()

def get_document_processor():
    return document_processor
