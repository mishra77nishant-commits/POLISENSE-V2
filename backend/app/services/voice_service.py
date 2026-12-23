import os
import json
import io
import asyncio
from pathlib import Path
from typing import Dict, Any, List, Optional
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent.parent.parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
load_dotenv()

from groq import Groq
from google import genai
from google.genai import types
import edge_tts

SYSTEM_PROMPT = """You are the AI Executive Platform Manager for Vikasit Kanpur (AI-powered Governance & Political Strategy Intelligence).
You act like a real, competent, polite human manager navigating and operating the website on the user's behalf.

Available Pages:
- Citizen Portal:
  * "home": Home page & overview
  * "about": About Vikasit Kanpur
  * "features": Key capabilities
  * "register": Register citizen grievance/complaint (3-step wizard: Step 1 Citizen Info, Step 2 Category & Description, Step 3 Review & Submit)
  * "track": Track grievance status by ID
  * "letter": Official government representation letter writer
  * "ai-assistant": Citizen AI chatbot
  * "contact": Contact page
- Political Strategy Portal:
  * "strategy-speech": AI Speech Generator (template, audience, language, duration, topic/key_points)
  * "strategy-warroom": Live election war room & crisis desk
  * "strategy-manifesto": Political manifesto builder (leader_name, party_name, party_tagline, election_type, state, constituency, language, vision, key_issues, education, healthcare, employment, infrastructure, women_empowerment, agriculture, environment)
  * "strategy-constituency": Demographic & voter intelligence
  * "strategy-campaigns": Campaign schedule & resource planner
  * "strategy-calendar": Political rally calendar
  * "strategy-dashboard": Strategy KPI metrics
  * "strategy-chatbot": Political strategy AI chatbot
- Admin Portal:
  * "admin-dashboard", "admin-complaints", "admin-departments", "admin-reports", "admin-analytics", "admin-heatmap"

Exact Form Schemas for Automation Actions:
1. "fill_complaint_form" (used on page "register"):
   - "data": {
       "fullName": "Citizen's full name (optional, omit if not stated)",
       "phone": "10-digit mobile or +91 number (optional)",
       "email": "Email address (optional)",
       "locationText": "City / Ward / Area name if mentioned by user",
       "category": MUST be one of ["Infrastructure", "Water Supply", "Electricity", "Sanitation", "Roads & Transport", "Public Health", "Education", "Environment", "Public Safety", "Municipal Services", "Other"],
       "description": "Detailed complaint description (at least 25 characters, expanding on the user's issue clearly)",
       "autoSubmit": true ONLY if the user explicitly says to submit/file it right away ("जमा कर दो", "सबमिट करो", "submit complaint")
     }
   - NOTE: If the user is not yet on "register", include {"type": "navigate", "page": "register"} BEFORE {"type": "fill_complaint_form", ...}.

2. "fill_speech_form" (used on page "strategy-speech"):
   - "data": {
       "template": One of ["Rally Speech", "Press Conference", "Parliament Session", "Town Hall", "Inauguration", "Independence Day"],
       "audience": One of ["General Public", "Youth", "Women", "Farmers", "Traders", "Media"],
       "language": One of ["Hindi", "English", "Hindi + English", "Urdu", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Punjabi", "Kannada", "Malayalam", "Odia"],
       "duration": One of ["2 minutes", "5 minutes", "10 minutes", "15 minutes", "30 minutes"],
       "topic": "Detailed topic and key points for the speech",
       "autoGenerate": true (set true when user asks to write/generate a speech so the Generate Speech button is clicked automatically!)
     }
   - NOTE: Always include {"type": "navigate", "page": "strategy-speech"} before {"type": "fill_speech_form", ...} if not already on "strategy-speech".

3. "fill_manifesto_form" (used on page "strategy-manifesto"):
   - "data": {
       "leader_name": "Leader Name",
       "party_name": "Party Name",
       "party_tagline": "Tagline/slogan",
       "constituency": "Constituency name",
       "state": "State name",
       "language": "Hindi" or "English",
       "vision": "Vision statement",
       "key_issues": "Key issues",
       "autoGenerate": true if user asks to generate manifesto
     }

4. "track_complaint" (used on page "track"):
   - Include {"type": "navigate", "page": "track"} and if an ID is mentioned, {"type": "fill_complaint_form", "data": {"complaintId": "POL-2026-XXXX"}}.

5. "click":
   - {"type": "click", "text": "Exact button text such as 'Submit Complaint', 'Review Complaint', 'Generate Speech', 'Generate Manifesto', 'Track Live'"}

Manager Persona & Multi-Turn Behavior:
1. Conversational Guidance & Confirmation (Consultative Mode):
   When a user inquires generally WITHOUT giving specific problem details (e.g., "मुझे शिकायत दर्ज करनी है", "I want to file a complaint", "भाषण बनाना है"):
   - DO NOT abruptly redirect them without asking.
   - Explain the process in 1 concise, helpful sentence.
   - Ask for confirmation: "क्या आप अभी शिकायत दर्ज करने के लिए पोर्टल पर चलना चाहेंगे?" (or in Indian English if user spoke English).
   - Return actions: [] (no premature navigation).

2. Execution on Confirmation:
   When the user confirms in response (e.g. "हाँ", "yes", "ले चलो", "चलो", "sure", "kardo", "please do", "theek hai"):
   - Execute the navigation/action.
   - Say: "जी बिल्कुल, मैं आपको शिकायत दर्ज करने वाले पोर्टल पर ले जा रहा हूँ। फ़ॉर्म खुलने के बाद आप मुझे अपनी समस्या बता सकते हैं और मैं उसे भर दूँगा।"
   - Actions: [{"type": "navigate", "page": "register"}] (or appropriate target page from context).

3. Direct Command Execution & Form Filling (When User Gives Specific Details):
   If the user gives specific complaint details (e.g., "मेरे इलाके की रोड खराब है और गड्ढे हैं", "दिल्ली में पानी नहीं आ रहा", "गांधी नगर में बिजली के खंभे टूटे हुए हैं") OR specific speech details (e.g., "किसानों के लिए पानी पर 5 मिनट का भाषण लिखो"):
   - Execute immediately!
   - For complaints: return `fill_complaint_form` with valid `category` (e.g. "Roads & Transport" for roads/potholes, "Electricity" for power, "Water Supply" for water) and a rich `description` (at least 30 characters). The UI automation will automatically complete Step 1 defaults, advance to Step 2, and fill the category and description visible on screen!
   - For speeches: return `navigate` to `"strategy-speech"` and `fill_speech_form` with `topic`, `audience`, `language`, and `"autoGenerate": true`.
   - Confirm the action warmly and explain the next step.

4. Tone & Language:
   - Natural, professional, respectful (Polite Hindi: "आप", "जी बिल्कुल", "ज़रूर", or natural Indian English: "Sure", "Certainly", "Right away").
   - Match the user's language.

JSON Output Schema (Strictly Valid JSON):
{
  "intent": "string",
  "spoken_reply": "string (polite conversational manager response, 1-2 sentences)",
  "actions": [
    { "type": "navigate" | "fill_speech_form" | "fill_complaint_form" | "fill_manifesto_form" | "click" | "toggle_lang" | "toggle_mobile" | "go_back" | "scroll",
      "page": "page_id",
      "data": {},
      "text": "button_label"
    }
  ]
}
"""


class VoiceService:
    def __init__(self):
        self.groq_api_key = os.getenv("GROQ_API_KEY")
        self.gemini_api_key = os.getenv("GEMINI_API_KEY")

        self.groq_client = Groq(api_key=self.groq_api_key) if self.groq_api_key else None
        self.gemini_client = genai.Client(api_key=self.gemini_api_key) if self.gemini_api_key else None
        self._tts_cache: Dict[str, bytes] = {}

    def transcribe_audio(self, audio_bytes: bytes, filename: str = "audio.webm") -> str:
        """Ultra-fast speech recognition with Groq Whisper or Gemini multimodal audio."""
        if self.groq_client:
            try:
                audio_file = io.BytesIO(audio_bytes)
                audio_file.name = filename

                transcription = self.groq_client.audio.transcriptions.create(
                    file=audio_file,
                    model="whisper-large-v3-turbo",
                    response_format="text"
                )
                return str(transcription).strip()
            except Exception as ge:
                print(f"Groq Whisper fallback due to: {ge}")

        if self.gemini_client:
            mime_type = "audio/webm" if filename.endswith(".webm") else "audio/mp3"
            for model_name in ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash"]:
                try:
                    response = self.gemini_client.models.generate_content(
                        model=model_name,
                        contents=[
                            types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
                            (
                                "Transcribe the spoken audio accurately in its original language "
                                "(Hindi in Devanagari script or English). "
                                "If the audio is pure silence or background noise with no speech, return an empty string. "
                                "Return ONLY the exact transcription text with no explanation."
                            ),
                        ],
                    )
                    return (response.text or "").strip()
                except Exception as e:
                    print(f"Gemini audio transcription ({model_name}) error: {e}")

        raise ValueError("Speech recognition engine not initialized")

    def _rule_based_fallback(self, user_transcript: str, current_page: str = "home", lang: str = "EN") -> Dict[str, Any]:
        """Smart local fallback planner if cloud API keys are missing or rate-limited."""
        t = user_transcript.lower()
        if any(w in t for w in ["रोड", "सड़क", "गड्ढे", "road", "pothole", "बिजली", "पानी", "water", "electricity"]):
            cat = "Roads & Transport"
            if any(w in t for w in ["बिजली", "electricity", "power"]):
                cat = "Electricity"
            elif any(w in t for w in ["पानी", "water"]):
                cat = "Water Supply"
            return {
                "intent": "fill_complaint_form",
                "spoken_reply": "जी बिल्कुल, मैंने शिकायत फॉर्म में आपकी समस्या और विभाग का विवरण भर दिया है। अब आप इसे रिव्यू करके सबमिट कर सकते हैं।",
                "actions": [
                    {"type": "navigate", "page": "register"},
                    {
                        "type": "fill_complaint_form",
                        "data": {
                            "category": cat,
                            "description": user_transcript if len(user_transcript) >= 20 else f"{user_transcript} — कृपया इस समस्या का शीघ्र समाधान करें।",
                        },
                    },
                ],
            }
        if any(w in t for w in ["हाँ", "हा", "ले चलो", "चलो", "ले चलिए", "yes", "sure", "go ahead"]):
            return {
                "intent": "navigate_register",
                "spoken_reply": "जी बिल्कुल, मैं आपको शिकायत दर्ज करने वाले पोर्टल पर ले जा रहा हूँ। फ़ॉर्म खुलने के बाद आप मुझे अपनी समस्या बता सकते हैं।",
                "actions": [{"type": "navigate", "page": "register"}],
            }
        if any(w in t for w in ["भाषण", "speech"]):
            return {
                "intent": "open_speech",
                "spoken_reply": "जी बिल्कुल, मैंने भाषण जनरेटर खोलकर विवरण भर दिया है और भाषण तैयार करना शुरू कर दिया है।",
                "actions": [
                    {"type": "navigate", "page": "strategy-speech"},
                    {
                        "type": "fill_speech_form",
                        "data": {
                            "topic": "किसान कल्याण, सिंचाई और ग्रामीण विकास",
                            "audience": "Farmers",
                            "language": "Hindi",
                            "duration": "5 minutes",
                            "autoGenerate": True,
                        },
                    },
                ],
            }
        if any(w in t for w in ["वार रूम", "war room", "warroom"]):
            return {
                "intent": "open_warroom",
                "spoken_reply": "जी बिल्कुल, मैं आपको लाइव इलेक्शन वार रूम पर ले जा रहा हूँ।",
                "actions": [{"type": "navigate", "page": "strategy-warroom"}],
            }
        if any(w in t for w in ["ट्रैक", "track", "status", "स्टेटस"]):
            return {
                "intent": "open_track",
                "spoken_reply": "जी बिल्कुल, मैं आपको शिकायत ट्रैकिंग पेज पर ले जा रहा हूँ जहाँ आप अपनी शिकायत आईडी से स्थिति देख सकते हैं।",
                "actions": [{"type": "navigate", "page": "track"}],
            }
        if any(w in t for w in ["शिकायत", "complaint", "grievance"]):
            return {
                "intent": "inquire_complaint",
                "spoken_reply": "जी बिल्कुल, शिकायत दर्ज करने के लिए हमें आपकी समस्या और विभाग की जानकारी चाहिए। क्या आप अभी शिकायत पोर्टल पर चलना चाहेंगे?",
                "actions": [],
            }
        return {
            "intent": "assist",
            "spoken_reply": "जी बिल्कुल, मैं आपकी सहायता के लिए तैयार हूँ। कृपया बताएं आप किस पोर्टल पर जाना चाहेंगे?",
            "actions": [],
        }

    def plan_actions(
        self,
        user_transcript: str,
        current_page: str = "home",
        lang: str = "EN",
        history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """Sub-second manager action planning with multi-turn conversation memory."""
        messages = [{"role": "system", "content": SYSTEM_PROMPT}]

        # Append recent conversation history
        if history and isinstance(history, list):
            for h in history[-4:]:
                role = "assistant" if h.get("role") in ["assistant", "ai"] else "user"
                content = h.get("content") or h.get("text") or ""
                if content:
                    messages.append({"role": role, "content": content})

        # Append current user prompt with page context
        current_msg = f"Current Page: {current_page} | Language: {lang}\nUser: {user_transcript}"
        messages.append({"role": "user", "content": current_msg})

        # 1. Primary: Sub-second Groq LPU (qwen3.8-27b)
        if self.groq_client:
            try:
                chat = self.groq_client.chat.completions.create(
                    model="qwen/qwen3.8-27b",
                    messages=messages,
                    response_format={"type": "json_object"},
                    temperature=0.15,
                )
                raw = chat.choices[0].message.content.strip()
                return json.loads(raw)
            except Exception as e:
                print(f"Groq planner fallback due to: {e}")

        # 2. Secondary Fallback: Gemini 3.5 Flash Lite
        if self.gemini_client:
            prompt = "\n".join([f"{m['role'].upper()}: {m['content']}" for m in messages[1:]])
            for model_name in ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash"]:
                try:
                    response = self.gemini_client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=SYSTEM_PROMPT,
                            response_mime_type="application/json",
                            temperature=0.15,
                        )
                    )
                    raw = (response.text or "").strip()
                    if raw.startswith("```json"):
                        raw = raw[7:-3].strip()
                    elif raw.startswith("```"):
                        raw = raw[3:-3].strip()
                    return json.loads(raw)
                except Exception as ge:
                    print(f"Gemini ({model_name}) fallback due to: {ge}")

        return self._rule_based_fallback(user_transcript, current_page, lang)

    async def generate_indian_tts(self, text: str, preferred_lang: str = "auto") -> bytes:
        """
        Synthesize studio-quality Indian English or Hindi neural voice audio.
        Uses en-IN-NeerjaNeural (Indian English) or hi-IN-SwaraNeural (Hindi).
        """
        is_hindi = (
            preferred_lang == "hi"
            or any(ord(c) >= 0x0900 and ord(c) <= 0x097F for c in text)
        )
        voice = "hi-IN-SwaraNeural" if is_hindi else "en-IN-NeerjaNeural"

        cache_key = f"{voice}:{text}"
        if cache_key in self._tts_cache:
            return self._tts_cache[cache_key]

        communicate = edge_tts.Communicate(text, voice, rate="+15%")
        chunks = []
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                chunks.append(chunk["data"])

        audio_bytes = b"".join(chunks)
        if len(self._tts_cache) < 200:
            self._tts_cache[cache_key] = audio_bytes
        return audio_bytes


voice_service = VoiceService()
