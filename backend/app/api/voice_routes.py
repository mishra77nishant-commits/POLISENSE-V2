import json
import logging
from typing import Any, Dict, List, Optional
from urllib.parse import quote
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

from app.services.voice_service import voice_service

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/voice",
    tags=["Voice Intelligence Engine"],
)


class VoiceTextRequest(BaseModel):
    text: str
    current_page: Optional[str] = "home"
    lang: Optional[str] = "EN"
    history: Optional[List[Dict[str, Any]]] = None


@router.get("/status")
async def voice_status():
    """Health check for voice assistant engine."""
    return {
        "status": "ready",
        "voice_engine": "Indian English & Hindi Neural Engine",
        "configured": bool(voice_service.groq_api_key or voice_service.gemini_api_key),
    }


@router.get("/tts")
async def stream_indian_tts(
    text: str = Query(..., description="Text to speak in Indian accent"),
    lang: str = Query("auto", description="Preferred language: auto, hi, or en-IN"),
):
    """
    Streams authentic Indian English (en-IN-NeerjaNeural) or Hindi (hi-IN-SwaraNeural)
    neural voice audio in MP3 format.
    """
    try:
        clean_text = text.strip()
        if not clean_text:
            raise HTTPException(status_code=400, detail="Text cannot be empty")

        audio_bytes = await voice_service.generate_indian_tts(clean_text, preferred_lang=lang)
        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Content-Length": str(len(audio_bytes)),
                "Accept-Ranges": "none",
                "Cache-Control": "public, max-age=3600",
            },
        )
    except Exception as e:
        logger.exception("Error generating Indian neural voice audio")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/process-audio")
async def process_voice_audio(
    file: UploadFile = File(...),
    current_page: str = Form("home"),
    lang: str = Form("EN"),
    history: Optional[str] = Form(None),
):
    """
    Accepts recorded voice audio, transcribes it, and plans website automation actions with conversational memory.
    """
    try:
        audio_bytes = await file.read()
        filename = file.filename or "recording.webm"
        print(f"\n========================================================")
        print(f"🎤 [AUDIO RECEIVED] Size: {len(audio_bytes)} bytes | Page: {current_page} | Lang: {lang}")

        # Parse history JSON if provided
        parsed_history: List[Dict[str, Any]] = []
        if history:
            try:
                parsed_history = json.loads(history)
            except Exception as pe:
                print(f"⚠️ Could not parse history JSON: {pe}")

        if not audio_bytes or len(audio_bytes) < 800:
            print("⚠️ [AUDIO EMPTY OR TOO SHORT]")
            msg = "माइक से आवाज़ नहीं मिली। कृपया माइक ऑन करके दोबारा बोलें।"
            return {
                "transcript": "",
                "spoken_reply": msg,
                "tts_url": f"/api/voice/tts?text={quote(msg)}&lang=hi",
                "actions": [],
            }

        transcript = voice_service.transcribe_audio(audio_bytes, filename=filename)
        print(f"📝 [WHISPER TRANSCRIPT]: '{transcript}'")

        clean = transcript.strip().lower().rstrip(".!?,")

        # Whisper hallucinates 'thank you' or 'you're welcome' when audio is pure silence
        if clean in ["thank you", "thank you.", "thank you very much", "thanks for watching", "you're welcome", ""]:
            print("⚠️ [DETECTED SILENCE / MUTED MIC HALLUCINATION]")
            msg = "माइक म्यूट लग रहा है, कोई आवाज़ नहीं आई। कृपया ब्राउज़र में सही माइक्रोफ़ोन चुनें।"
            return {
                "transcript": "[म्यूट / कोई आवाज़ नहीं मिली]",
                "spoken_reply": msg,
                "tts_url": f"/api/voice/tts?text={quote(msg)}&lang=hi",
                "actions": [],
            }

        # Plan UI Actions using Groq / Gemini with conversation history
        plan = voice_service.plan_actions(
            user_transcript=transcript,
            current_page=current_page,
            lang=lang,
            history=parsed_history,
        )
        print(f"🤖 [PLAN RETURNED]: {plan}")
        print("========================================================\n")

        spoken_reply = plan.get("spoken_reply", "Action completed.")
        tts_url = f"/api/voice/tts?text={quote(spoken_reply)}&lang={lang}"

        return {
            "transcript": transcript,
            "spoken_reply": spoken_reply,
            "tts_url": tts_url,
            "intent": plan.get("intent", "automate"),
            "actions": plan.get("actions", []),
        }

    except Exception as e:
        logger.exception("Error processing voice audio")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/process-text")
async def process_voice_text(payload: VoiceTextRequest):
    """
    Sub-second typed command processor with conversational history.
    """
    try:
        plan = voice_service.plan_actions(
            user_transcript=payload.text,
            current_page=payload.current_page or "home",
            lang=payload.lang or "EN",
            history=payload.history,
        )
        spoken_reply = plan.get("spoken_reply", "Action completed.")
        tts_url = f"/api/voice/tts?text={quote(spoken_reply)}&lang={payload.lang or 'auto'}"

        return {
            "transcript": payload.text,
            "spoken_reply": spoken_reply,
            "tts_url": tts_url,
            "intent": plan.get("intent", "automate"),
            "actions": plan.get("actions", []),
        }
    except Exception as e:
        logger.exception("Error processing voice text")
        raise HTTPException(status_code=500, detail=str(e))
