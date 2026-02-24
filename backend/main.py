from fastapi import FastAPI, UploadFile, File, Depends
from fastapi.middleware.cors import CORSMiddleware
import logging

from services.processor import get_document_processor

# ---------------------------------------------------
# Logging configuration
# ---------------------------------------------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Smart Study Helper API", version="1.0.0")

# ---------------------------------------------------
# CORS — FRONTEND SUPPORT
# ---------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from routers.upload import router as upload_router
from routers.quiz import router as quiz_router
from routers.flashcards import router as flashcards_router
from routers.qa import router as qa_router

app.include_router(upload_router)
app.include_router(quiz_router)
app.include_router(flashcards_router)
app.include_router(qa_router)

logger.info("✔ All specialized routers loaded successfully")

# ---------------------------------------------------
# Legacy Upload Route (/upload/)
# ---------------------------------------------------
@app.post("/upload/")
async def legacy_upload_endpoint(
    file: UploadFile = File(...),
    processor=Depends(get_document_processor),
):
    """
    Legacy upload endpoint using the same processing logic 
    as /study/upload but kept here for backward compatibility.
    """

    logger.info(f"📁 Legacy upload called: {file.filename}")

    # Use imported function from routers.study
    return await process_upload_file(file, processor)

# ---------------------------------------------------
# Run With: uvicorn main:app --reload
# ---------------------------------------------------
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
