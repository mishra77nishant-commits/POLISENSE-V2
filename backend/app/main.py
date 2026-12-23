import sys
import asyncio

# Ensure UTF-8 console output on Windows
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Fix Playwright subprocess support on Windows
if sys.platform == "win32":
    asyncio.set_event_loop_policy(
        asyncio.WindowsProactorEventLoopPolicy()
    )

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Existing API imports
from app.api.speech_routes import router as speech_router
from app.api.voice_routes import router as voice_router

# Complaint verification API
from app.api.complaint_routes import router as complaint_router


app = FastAPI(
    title="Vikasit Kanpur Backend",
    description=(
        "AI-powered speech generation, "
        "voice assistance and citizen complaint "
        "image verification platform."
    ),
    version="1.1.0",
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8443",
        "http://127.0.0.1:8443",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",

        "https://polisence-governance-ai.vercel.app",

        "https://polisense-ai-speech-generator.vercel.app",
        "https://polisense-ai-speech-generator-aur4118j3-polisence.vercel.app",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def home():
    return {
        "message": "Vikasit Kanpur Backend is Running!",
        "status": "success",
        "version": "1.1.0",
        "modules": [
            "Speech Generator",
            "Voice Assistant",
            "Citizen Complaint AI Verification"
        ]
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "vikasit-kanpur-backend",
    }


# Register existing APIs
app.include_router(speech_router)
app.include_router(voice_router)

# Register Citizen Complaint Verification API
app.include_router(complaint_router)