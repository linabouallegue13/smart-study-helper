import os
import tempfile
import logging
from fastapi import UploadFile, HTTPException
from services.processor import DocumentProcessor

logger = logging.getLogger(__name__)

async def process_upload_file(
    file: UploadFile,
    processor: DocumentProcessor,
    source: str = "upload"
):
    logger.info(f"Processing upload: {file.filename} (source={source})")
    ext = os.path.splitext(file.filename)[1].lower()

    if ext not in processor.supported_formats:
        raise HTTPException(400, f"Unsupported format. Supported: {processor.supported_formats}")

    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(await file.read())
            temp_path = tmp.name

        text = processor.process_file_to_text(temp_path, ext)
        
        if len(text.strip()) < 50:
            raise HTTPException(400, "Document contains too little usable text.")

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
