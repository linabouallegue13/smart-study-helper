import logging
from fastapi import APIRouter, HTTPException, Depends
from models.study import QuestionRequest
from services.processor import get_document_processor, DocumentProcessor

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/study", tags=["Q&A"])

@router.post("/ask/")
async def ask_question(
    payload: QuestionRequest,
    processor: DocumentProcessor = Depends(get_document_processor),
):
    try:
        answer = await processor.answer_question(payload.question)
        return {"question": payload.question, "answer": answer}
    except Exception as e:
        logger.error(f"Error in /ask/: {e}")
        raise HTTPException(status_code=500, detail="Error answering question")
