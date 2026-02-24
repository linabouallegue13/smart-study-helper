from fastapi import APIRouter, File, UploadFile, Depends
from services.processor import get_document_processor, DocumentProcessor
from .study_utils import process_upload_file

router = APIRouter(prefix="/study", tags=["Upload"])

@router.post("/upload/")
async def upload_document(
    file: UploadFile = File(...),
    processor: DocumentProcessor = Depends(get_document_processor),
):
    return await process_upload_file(file, processor, source="study/upload")

@router.post("/summarize")
async def summarize_document(
    file: UploadFile = File(...),
    processor: DocumentProcessor = Depends(get_document_processor)
):
    return await process_upload_file(file, processor, source="summarize")
