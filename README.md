# 🏛️ POLISENCE AI — Voice-Enabled E-Governance & Political Intelligence Platform

[![Vercel Deployment](https://img.shields.io/badge/Deploy-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Bundler-Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![Indian Neural Voice](https://img.shields.io/badge/Voice-Indian_EN_%26_Hindi-FF9933?style=for-the-badge&logo=soundcharts&logoColor=white)](https://github.com/Nishantdixit17/PolisenseAI--Egovernence-voice-version)

> **POLISENCE** is an AI-powered national e-governance and strategic decision intelligence platform. It bridges citizens, political leaders, and administrative authorities through **Autonomous Voice Agents**, real-time grievance redressal, multi-dialect strategic speech generation, election war rooms, and predictive analytics.

---

## 🌟 Key Highlights & Innovations

### 1. 🎙️ Executive Platform Manager (Voice Concierge)
* **True Manager Persona**: Operates the entire platform on the user's behalf via natural voice commands.
* **Consultative Guidance**: Rather than abruptly redirecting users upon generic inquiries, the manager explains the process and confirms user consent (*"क्या आप अभी शिकायत पोर्टल पर चलना चाहेंगे?"*).
* **Multi-Turn Memory**: Remembers context across turns—handles confirmations (*"हाँ ले चलो"*), extracts details, and automatically fills forms.
* **Proactive Next-Step Guidance**: Guides users on subsequent steps such as tracking grievance IDs, generating debate counters, and downloading official representation letters.

### 2. 🇮🇳 Authentic Indian Neural Voices & Sub-Second Latency
* **Bilingual Indian Accents**:
  * **Hindi**: Studio-quality neural voice (`hi-IN-SwaraNeural`).
  * **Indian English**: Authentic Indian English neural voice (`en-IN-NeerjaNeural`).
* **Sub-Second Execution**: Sub-second UI action planning and real-time audio streaming.
* **Smart Noise & Silence Filtering**: Filters mic silence hallucinations and background noise with visual VU volume metering.
* **Dual-Trigger Controls**: Dedicated recording button with live VU visualizer + inline quick-mic button beside the typing bar.
* **One-Click Clear Chat**: Clears UI conversation state and halts active audio on demand.

### 3. 🏛️ Citizen E-Governance Suite
* **Grievance Registration**: Intelligent categorization (roads, water, electricity, sanitation, education) with automated department routing.
* **Real-Time Grievance Tracking**: Timeline visualization tracking complaints from *Pending → Under Review → Assigned → Resolved*.
* **Official Representation Letter Writer**: Generates legally structured representation letters to MLAs, MPs, and Municipal Commissioners with export to PDF.
* **Citizen AI Assistant**: Multilingual 24/7 civic assistant answering government scheme inquiries.

### 4. 🗳️ Political Strategy & War Room Intelligence
* **AI Speech Generator**: Tailors speeches by audience (farmers, youth, women, rural/urban voters), duration, tone, and language with instant PDF/TXT download.
* **Live Election War Room**: Crisis desk monitoring breaking developments and generating rapid rebuttal statements.
* **Political Manifesto Builder**: Generates sector-by-sector policy manifestos aligned with regional demographics.
* **Voter & Demographic Analytics**: Heatmaps and constituency-level sentiment indicators.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    User([Citizen / Campaign Strategist]) -->|Voice / Text| VoiceWidget[Voice Assistant Widget]
    VoiceWidget -->|Click-to-Record WebM Audio| BackendAPI[FastAPI Voice Engine]

    subgraph Backend Engine
        BackendAPI --> STT[Whisper Large Speech Recognition]
        STT --> ManagerCore[Platform Manager Multi-Turn Reasoning]
        ManagerCore --> TTS[Indian Neural TTS Engine]
        TTS --> AudioStream[Streaming MP3 Audio]
    end

    ManagerCore -->|JSON UI Automation Schema| ActionRunner[Frontend Action Runner]
    ActionRunner -->|Navigate| Router[App Routing & Page Controller]
    ActionRunner -->|Auto-Fill| FormEngine[Form & Input Dispatcher]
    ActionRunner -->|Click| ButtonClick[Synthetic Button Automation]

    AudioStream --> VoiceWidget
```

---

## 🚀 Deployment Guide

### Deploying Frontend on Vercel

The repository includes a ready-to-deploy `vercel.json` configuration.

#### Option A: One-Click Vercel Import (Recommended)
1. Push this repo to your GitHub account.
2. Go to [Vercel Dashboard](https://vercel.com/new) and click **Import Repository**.
3. Set **Framework Preset**: `Vite`.
4. If prompted for **Root Directory**:
   * Leave as `./` (the root `vercel.json` automatically triggers `cd frontend && npm install && npm run build`), **OR** select `frontend`.
5. Click **Deploy**.

#### Option B: Vercel CLI
```bash
cd frontend
npm install -g vercel
vercel
```

---

### Deploying Backend (Render / Railway / Docker / VPS)

#### Prerequisites
Create a `.env` file in the `backend/` directory based on `.env.example`:
```env
GROQ_API_KEY=your_groq_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
PORT=8000
```

#### Run with Uvicorn / Virtual Environment:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate    # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

#### Production Dockerfile:
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

---

## 💻 Local Development Setup

### 1. Clone the Repository
```bash
git clone https://github.com/Nishantdixit17/PolisenseAI--Egovernence-voice-version.git
cd PolisenseAI--Egovernence-voice-version
```

### 2. Start the Backend Server
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in your GROQ_API_KEY and GEMINI_API_KEY in .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
API Documentation will be live at: `http://localhost:8000/docs`

### 3. Start the Frontend Application
```bash
cd ../frontend
npm install
npm run dev
```
Frontend will be accessible at: `http://localhost:5173`

---

## 🎤 Hackathon & Event Showcase Script

To demonstrate the full power of POLISENCE at your presentation or demo:

| Step | User Action | System / Assistant Response | UI Automation Trigger |
| :--- | :--- | :--- | :--- |
| **1. Consultative Inquiry** | Click Mic & say: *"मुझे शिकायत दर्ज करनी है"* | *"जी बिल्कुल, शिकायत दर्ज करने के लिए हमें आपकी समस्या और विभाग की जानकारी चाहिए। क्या आप पोर्टल पर चलना चाहेंगे?"* | Stays on current page; waits for consent. |
| **2. Consent Confirmation** | Say: *"हाँ ले चलो"* | *"जी बिल्कुल, मैं आपको शिकायत दर्ज करने वाले पोर्टल पर ले जा रहा हूँ। फ़ॉर्म खुलने के बाद आप समस्या बता सकते हैं।"* | Automatically navigates to `/register`. |
| **3. Detail Extraction** | Say: *"गांधी नगर में बिजली के खंभे टूटे हुए हैं और बिजली नहीं आ रही"* | *"जी, मैंने बिजली विभाग के अंतर्गत शिकायत विवरण भर दिया है। सबमिट के बाद आप ट्रैकिंग आईडी से ट्रैक कर सकते हैं।"* | Auto-fills complaint category, location, and description. |
| **4. Direct Execution** | Say: *"भाषण जनरेटर खोलो और युवाओं के रोज़गार पर भाषण लिखो"* | Takes user directly to speech portal, fills topic & audience, and prepares draft. | Immediate navigation + form fill. |
| **5. Accent & Clear** | Switch to **🇮🇳 Indian EN** or click **Clear Chat** | Wipes chat context instantly with zero visual clutter. | Chat cleared. |

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS, Web Audio API, Web Speech API |
| **Backend API** | FastAPI, Python 3.11+, Uvicorn, Pydantic |
| **AI Reasoning & STT** | Groq LPU (`qwen3.8-27b`, Whisper Large v3 Turbo), Gemini 3.5 Flash |
| **Voice Synthesis** | Microsoft Edge Neural Studio (`en-IN-NeerjaNeural`, `hi-IN-SwaraNeural`) |
| **Document Generation**| ReportLab, FPDF2, PDF typography engines |
| **Deployment** | Vercel (Frontend), Render / Railway / Docker (Backend) |

---

## 📄 License & Attribution

Developed for **POLISENCE AI E-Governance & Democracy Intelligence**.  
Built for transparent public service, accessible governance, and data-driven civic leadership.
