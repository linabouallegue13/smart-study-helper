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

# ---------------------------------------------------
# Load Study Router
# ---------------------------------------------------
try:
    from routers.study import router, process_upload_file
    app.include_router(router)
    logger.info("✔ Study router loaded successfully")
except Exception as e:
    logger.error(f"❌ Failed to load study router: {e}")

# ---------------------------------------------------
# Root (Test Route)
# ---------------------------------------------------
@app.get("/")
async def root():
    return {
        "message": "Smart Study Helper API",
        "status": "active"
    }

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
