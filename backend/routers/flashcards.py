import os
import tempfile
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends, Query
from services.processor import get_document_processor, DocumentProcessor

router = APIRouter(prefix="/study", tags=["Flashcards"])

@router.post("/generate-flashcards")
async def generate_flashcards_from_file(
    file: UploadFile = File(...),
    num_cards: int = Query(10, ge=1, le=30),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in processor.supported_formats:
        raise HTTPException(400, "Unsupported format")

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(await file.read())
            temp_path = tmp.name

        text = processor.process_file_to_text(temp_path, ext)
        if len(text.strip()) < 80:
            raise HTTPException(400, "Not enough text for flashcards")

        flashcards = processor.generate_flashcards(text, num_cards)
        return {"filename": file.filename, "num_cards": len(flashcards), "flashcards": flashcards, "status": "success"}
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
