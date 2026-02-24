# BrainBuddy — Smart Study Helper

AI-powered study assistant that transforms lecture notes into summaries, quizzes, flashcards, and Q&A.

## Project Structure

```
smart-study-helper/
├── backend/          # Python FastAPI server
│   ├── main.py       # App entry point (uvicorn)
│   ├── routers/      # API route handlers
│   ├── services/     # Business logic (document processing)
│   └── requirements.txt
│
└── frontend/         # Vanilla JS + Vite dev server
    ├── index.html    # Single-page app entry
    ├── js/app.js     # Application logic
    ├── styles/       # CSS
    └── package.json
```

## Getting Started

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
uvicorn main:app --reload
```

The API runs on `http://localhost:8000`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The dev server runs on `http://localhost:5173` with an API proxy to the backend.
