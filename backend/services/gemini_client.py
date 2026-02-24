import os
import logging
import google.generativeai as genai
from dotenv import load_dotenv

logger = logging.getLogger(__name__)
load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

class GeminiClient:
    def __init__(self):
        self.gemini_available = False
        self.model = None
        self.available_models = []
        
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

    def _discover_available_models(self):
        try:
            models = genai.list_models()
            self.available_models = [m.name for m in models if 'generateContent' in m.supported_generation_methods]
            logger.info(f"🔍 Found {len(self.available_models)} available models")
        except Exception as e:
            logger.error(f"❌ Failed to list models: {e}")
            self.available_models = []

    def _initialize_best_model(self):
        if not self.available_models:
            self.gemini_available = False
            return

        preferred_models = [
            'models/gemini-1.5-flash',
            'models/gemini-1.5-pro',
            'models/gemini-1.0-pro',
            'models/gemini-pro'
        ]
        
        for name in self.available_models:
            if name not in preferred_models:
                preferred_models.append(name)

        for model_name in preferred_models:
            if model_name in self.available_models:
                try:
                    short_name = model_name.replace('models/', '')
                    self.model = genai.GenerativeModel(short_name)
                    # Test simple call
                    self.model.generate_content("Hello")
                    self.gemini_available = True
                    logger.info(f"✅ Initialized model: {model_name}")
                    return
                except Exception:
                    continue
        
        logger.error("❌ All Gemini model initialization failed.")
        self.gemini_available = False

    def generate_content(self, prompt: str) -> str:
        if not self.gemini_available or not self.model:
            return None
        try:
            response = self.model.generate_content(prompt)
            if response and response.text:
                return response.text.strip()
        except Exception as e:
            logger.error(f"Generate content failed: {e}")
        return None
