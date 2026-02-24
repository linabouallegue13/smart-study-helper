import os
import logging
import re
import google.generativeai as genai
from fastapi import HTTPException
import fitz
from dotenv import load_dotenv
import json
from typing import List, Dict

# Configuration du logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")


class DocumentProcessor:
    def __init__(self):
        self.last_extracted_text = ""
        self.supported_formats = ['.pdf', '.txt']
        self.gemini_available = False
        self.model = None
        self.available_models = []
        self.document_text = ""            # full extracted text
        self.current_document_text = ""    # specifically for Q&A

        # Initialize Gemini
        if GEMINI_API_KEY:
            try:
                genai.configure(api_key=GEMINI_API_KEY)
                self._discover_available_models()
                self._initialize_best_model()
            except Exception as e:
                logger.error(f"❌ Gemini configuration failed: {e}")
                self.gemini_available = False
        else:
            logger.warning("⚠️ GEMINI_API_KEY is not set. Gemini features unavailable.")

    # ---------------------------------------------------------------------
    # MODEL DISCOVERY & INITIALIZATION
    # ---------------------------------------------------------------------

    def _discover_available_models(self):
        """Discover all models available."""
        try:
            models = genai.list_models()
            self.available_models = []

            for model in models:
                if 'generateContent' in model.supported_generation_methods:
                    self.available_models.append(model.name)
                    logger.info(f"📋 Available model: {model.name}")

            logger.info(f"🔍 Found {len(self.available_models)} available models")

        except Exception as e:
            logger.error(f"❌ Failed to list models: {e}")
            self.available_models = []

    def _initialize_best_model(self):
        """Initialize the best available Gemini model."""
        if not self.available_models:
            logger.error("❌ No available models found.")
            self.gemini_available = False
            return

        preferred_models = [
            'models/gemini-1.5-flash',
            'models/gemini-1.5-pro',
            'models/gemini-1.0-pro',
            'models/gemini-pro'
        ]

        # Extend preferences with all available models
        for model_name in self.available_models:
            if model_name not in preferred_models:
                preferred_models.append(model_name)

        # Try each model
        for model_name in preferred_models:
            if model_name in self.available_models:
                try:
                    short_name = model_name.replace('models/', '')
                    self.model = genai.GenerativeModel(short_name)

                    # test
                    test_response = self.model.generate_content("Hello")
                    if test_response and test_response.text:
                        self.gemini_available = True
                        logger.info(f"✅ Successfully initialized model: {model_name}")
                        return

                except Exception as e:
                    logger.warning(f"❌ Model {model_name} failed: {e}")
                    continue

        logger.error("❌ All model initialization failed.")
        self.gemini_available = False

    # ---------------------------------------------------------------------
    # FILE PROCESSING
    # ---------------------------------------------------------------------

    def extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text from PDF using PyMuPDF."""
        try:
            logger.info(f"Extracting PDF text: {file_path}")
            doc = fitz.open(file_path)
            text = ""

            for page in doc:
                text += page.get_text() + "\n\n"

            doc.close()
            cleaned = self.clean_extracted_text(text)
            logger.info(f"PDF extraction complete ({len(cleaned)} chars)")
            return cleaned

        except Exception as e:
            logger.error(f"PDF extraction error: {e}")
            raise Exception("Erreur lors de l'extraction du texte du PDF")

    def clean_extracted_text(self, text: str) -> str:
        """Clean extracted text."""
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

    def extract_text_from_txt(self, file_path: str) -> str:
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                return self.clean_extracted_text(f.read())
        except Exception as e:
            logger.error(f"TXT extraction error: {e}")
            raise Exception("Erreur lecture fichier texte")

    def process_file_to_text(self, file_path: str, ext: str) -> str:
        if ext == '.pdf':
            return self.extract_text_from_pdf(file_path)
        elif ext == '.txt':
            return self.extract_text_from_txt(file_path)
        else:
            raise Exception("Format non supporté")

    # ---------------------------------------------------------------------
    # SUMMARY GENERATION
    # ---------------------------------------------------------------------

    def generate_summary(self, text: str) -> str:
        if not self.gemini_available:
            return self._generate_basic_summary(text)

        try:
            logger.info("Generating summary with Gemini...")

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

            response = self.model.generate_content(prompt)
            if response and response.text:
                return response.text.strip()

            return self._generate_basic_summary(text)

        except Exception as e:
            logger.error(f"Summary failed: {e}")
            return self._generate_basic_summary(text)

    def _generate_basic_summary(self, text: str) -> str:
        clean = re.sub(r'\s+', ' ', text)
        sentences = clean.split('.')[:6]

        return (
            "# Résumé du Document\n\n"
            "## Points Principaux\n"
            + "\n".join(f"- {s.strip()}" for s in sentences if s.strip())
        )

    # ---------------------------------------------------------------------
    # QUIZ GENERATION
    # ---------------------------------------------------------------------

    def generate_quiz(self, text: str, n=10) -> List[Dict]:
        if not self.gemini_available:
            return self._generate_basic_quiz(text, n)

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

            response = self.model.generate_content(prompt)
            data = self._extract_json_from_response(response.text)

            if data and "quiz" in data:
                return data["quiz"]

            return self._generate_basic_quiz(text, n)

        except Exception:
            return self._generate_basic_quiz(text, n)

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

    # ---------------------------------------------------------------------
    # FLASHCARDS
    # ---------------------------------------------------------------------

    def generate_flashcards(self, text: str, n=15):
        if not self.gemini_available:
            return self._generate_basic_flashcards(text, n)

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

            response = self.model.generate_content(prompt)
            data = self._extract_json_from_response(response.text)

            if data and "flashcards" in data:
                return data["flashcards"]

            return self._generate_basic_flashcards(text, n)

        except Exception:
            return self._generate_basic_flashcards(text, n)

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

    # ---------------------------------------------------------------------
    # UTILS
    # ---------------------------------------------------------------------

    def _extract_json_from_response(self, txt: str):
        try:
            m = re.search(r'\{.*\}', txt, re.DOTALL)
            return json.loads(m.group()) if m else None
        except Exception:
            return None

    # ---------------------------------------------------------------------
    # Q&A — THE GOOD FUNCTION
    # ---------------------------------------------------------------------

    def ask_question(self, question: str, context_text: str = None) -> str:
        """Answer a question based only on the document."""
        if not context_text:
            context_text = self.current_document_text

        if not context_text:
            return "No document content available. Upload a document first."

        if not self.gemini_available:
            return self._generate_basic_answer(question, context_text)

        try:
            prompt = f"""
            DOCUMENT:
            {context_text[:6000]}

            QUESTION:
            {question}

            RÉPONDS UNIQUEMENT AVEC LES INFORMATIONS DU DOCUMENT.
            """

            response = self.model.generate_content(prompt)

            return response.text.strip() if response and response.text else \
                self._generate_basic_answer(question, context_text)

        except Exception:
            return self._generate_basic_answer(question, context_text)

    def _generate_basic_answer(self, question, context):
        q = question.lower()
        sentences = [s.strip() for s in context.split('.') if s.strip()]
        matches = [s for s in sentences if any(w in s.lower() for w in q.split())]

        if matches:
            return "D'après le document :\n" + "\n".join(f"- {m}" for m in matches[:3])

        return "Je n'ai rien trouvé dans le document concernant cette question."

    def set_current_document_text(self, text: str):
        self.current_document_text = text


    async def answer_question(self, question: str) -> str:
        """
        Answer a question based on the extracted document text.
        """
        if not self.last_extracted_text:
            return "Aucun document n'a été téléchargé. Téléverse un fichier avant de poser une question."

        # Si Gemini est disponible → vraie réponse intelligente
        if self.gemini_available:
            try:
                prompt = f"""
                DOCUMENT :
                {self.last_extracted_text[:6000]}

                QUESTION :
                {question}

                Réponds uniquement en utilisant les informations du document.
                """

                response = self.model.generate_content(prompt)

                if response and response.text:
                    return response.text.strip()

            except Exception as e:
                print("Gemini error:", e)

        # Sinon → fallback simple
        return self._generate_basic_answer(question, self.last_extracted_text)

# ---------------------------------------------------------------------
# GLOBAL INSTANCE
# ---------------------------------------------------------------------

document_processor = DocumentProcessor()

def get_document_processor():
    return document_processor
