import os
import re
import fitz
import logging

logger = logging.getLogger(__name__)

class TextExtractor:
    def __init__(self):
        self.supported_formats = ['.pdf', '.txt']

    def clean_text(self, text: str) -> str:
        if not text:
            return ""
        text = re.sub(r'\s+', ' ', text)
        patterns = [
            r'\bpage\s*\d+\b',
            r'\b\d+\s*/\s*\d+\b',
            r'[\x00-\x08\x0B-\x1F\x7F]'
        ]
        for pattern in patterns:
            text = re.sub(pattern, '', text, flags=re.IGNORECASE)
        return text.strip()

    def from_pdf(self, file_path: str) -> str:
        try:
            doc = fitz.open(file_path)
            text = ""
            for page in doc:
                text += page.get_text() + "\n\n"
            doc.close()
            return self.clean_text(text)
        except Exception as e:
            logger.error(f"PDF extraction error: {e}")
            raise Exception("Failed to extract text from PDF")

    def from_txt(self, file_path: str) -> str:
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                return self.clean_text(f.read())
        except Exception as e:
            logger.error(f"TXT extraction error: {e}")
            raise Exception("Failed to read text file")

    def process_file(self, file_path: str, ext: str) -> str:
        if ext == '.pdf':
            return self.from_pdf(file_path)
        elif ext == '.txt':
            return self.from_txt(file_path)
        else:
            raise Exception(f"Unsupported format: {ext}")
