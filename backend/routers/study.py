import os
import tempfile
import logging
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import List, Dict

from services.processor import get_document_processor, DocumentProcessor

logger = logging.getLogger(__name__)

# ------------------------------------------------------
# ROUTER (must be FIRST!)
# ------------------------------------------------------
router = APIRouter(prefix="/study", tags=["Study Helper"])


# ------------------------------------------------------
# MODELS
# ------------------------------------------------------
class QuestionRequest(BaseModel):
    question: str


# ------------------------------------------------------
# ROOT + HEALTH
# ------------------------------------------------------
@router.get("/")
async def root():
    return {"message": "Study Router", "status": "active"}


@router.get("/health")
async def health_check(processor: DocumentProcessor = Depends(get_document_processor)):
    gemini_status = "loaded" if processor.gemini_available else "unavailable"
    return {
        "status": "healthy",
        "model_status": gemini_status,
        "supported_formats": processor.supported_formats,
        "message": "Ready to process documents and generate study material."
    }


# ------------------------------------------------------
# SHARED UPLOAD PROCESSOR
# ------------------------------------------------------
async def process_upload_file(
    file: UploadFile,
    processor: DocumentProcessor,
    source: str = "upload"
):
    logger.info(f"Processing upload: {file.filename} (source={source})")

    ext = os.path.splitext(file.filename)[1].lower()

    if ext not in processor.supported_formats:
        raise HTTPException(400, f"Unsupported file format. Supported: {processor.supported_formats}")

    temp_path = None

    try:
        # Save temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(await file.read())
            temp_path = tmp.name

        # Extract text
        text = processor.process_file_to_text(temp_path, ext)
        processor.last_extracted_text = text

        if len(text.strip()) < 50:
            raise HTTPException(400, "Document contains too little usable text.")

        # Summary generation
        summary = processor.generate_summary(text)

        return {
            "filename": file.filename,
            "text_length": len(text),
            "summary": summary,
            "status": "success",
            "source": source
        }

    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


# ------------------------------------------------------
# UPLOAD (used by frontend)
# ------------------------------------------------------
@router.post("/upload/")
async def upload_document(
    file: UploadFile = File(...),
    processor: DocumentProcessor = Depends(get_document_processor),
):
    return await process_upload_file(file, processor, source="study/upload")


# ------------------------------------------------------
# ASK / Q&A ENDPOINT
# ------------------------------------------------------
@router.post("/ask/")
async def ask_question(
    payload: QuestionRequest,
    processor: DocumentProcessor = Depends(get_document_processor),
):
    try:
        question = payload.question
        answer = await processor.answer_question(question)
        return {"question": question, "answer": answer}
    except Exception as e:
        logger.error(f"Error in /ask/: {e}")
        raise HTTPException(status_code=500, detail="Error answering question")

# ------------------------------------------------------
# SUMMARIZE
# ------------------------------------------------------


@router.post("/summarize")
async def summarize_document(
    file: UploadFile = File(...),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    return await process_upload_file(file, processor, source="summarize")


# ------------------------------------------------------
# QUIZ GENERATION
# ------------------------------------------------------
@router.post("/generate-quiz")
async def generate_quiz_from_file(
    file: UploadFile = File(...),
    num_questions: int = Query(5, ge=1, le=20),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    logger.info(f"Generating quiz from: {file.filename}")

    temp_path = None
    ext = os.path.splitext(file.filename)[1].lower()

    if ext not in processor.supported_formats:
        raise HTTPException(400, "Unsupported file format")

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(await file.read())
            temp_path = tmp.name

        text = processor.process_file_to_text(temp_path, ext)

        if len(text.strip()) < 80:
            raise HTTPException(400, "Not enough text to generate a quiz")

        quiz = processor.generate_quiz(text, num_questions)

        return {
            "filename": file.filename,
            "num_questions": len(quiz),
            "quiz": quiz,
            "status": "success"
        }

    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


@router.post("/generate-quiz-from-text")
async def generate_quiz_from_text(
    text: str,
    num_questions: int = Query(5, ge=1, le=20),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    if len(text.strip()) < 50:
        raise HTTPException(400, "Text too short")

    quiz = processor.generate_quiz(text, num_questions)
    return {"num_questions": len(quiz), "quiz": quiz, "status": "success"}


# ------------------------------------------------------
# FLASHCARDS
# ------------------------------------------------------
@router.post("/generate-flashcards")
async def generate_flashcards_from_file(
    file: UploadFile = File(...),
    num_cards: int = Query(10, ge=1, le=30),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    logger.info(f"Generating flashcards from: {file.filename}")

    temp_path = None
    ext = os.path.splitext(file.filename)[1].lower()

    if ext not in processor.supported_formats:
        raise HTTPException(400, "Unsupported file format")

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(await file.read())
            temp_path = tmp.name

        text = processor.process_file_to_text(temp_path, ext)

        if len(text.strip()) < 80:
            raise HTTPException(400, "Not enough text to generate flashcards")

        flashcards = processor.generate_flashcards(text, num_cards)

        return {
            "filename": file.filename,
            "num_cards": len(flashcards),
            "flashcards": flashcards,
            "status": "success"
        }

    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)


@router.post("/generate-flashcards-from-text")
async def generate_flashcards_from_text(
    text: str,
    num_cards: int = Query(10, ge=1, le=30),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    if len(text.strip()) < 50:
        raise HTTPException(400, "Text too short")

    flashcards = processor.generate_flashcards(text, num_cards)
    return {"num_cards": len(flashcards), "flashcards": flashcards, "status": "success"}
