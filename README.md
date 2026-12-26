<div align="center">

# FactByte

**All-Technology Deep Research & Free Local AI Verification Platform**

*Research any Computer Science, IT, or emerging technology topic with live cited reports — and verify whether photos, videos, or text are AI-generated or real, 100% free and locally.*

[![Live Demo](https://img.shields.io/badge/Live%20Demo-factbyte.vercel.app-2E3D28?style=for-the-badge&logo=vercel&logoColor=A9B887)](https://factbyte.vercel.app/)
![Next.js](https://img.shields.io/badge/Next.js-14-2E3D28?style=for-the-badge&logo=next.js&logoColor=E8E9DF)
![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.10+-2E3D28?style=for-the-badge&logo=fastapi&logoColor=A9B887)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-2E3D28?style=for-the-badge&logo=tailwindcss&logoColor=A9B887)
![Google Gemini](https://img.shields.io/badge/Gemini-Free%20Tier-2E3D28?style=for-the-badge&logo=google&logoColor=E8E9DF)
![License](https://img.shields.io/badge/License-Apache%202.0-A9B887?style=for-the-badge&labelColor=2E3D28)

<br /><br />

**Try it live:** [https://factbyte.vercel.app](https://factbyte.vercel.app/) · **GitHub:** [github.com/vishvam26/FactByte](https://github.com/vishvam26/FactByte)

<br />

<img src="assets/factbyte-home.jpg" alt="FactByte Home — All-Technology Research with Interactive Pixel Companion" width="90%" />

</div>

---

## Screenshots

| Home — Tech Research & Interactive Companion | Live Research Monitor — `FACTBYTE HQ` |
| :---: | :---: |
| ![FactByte Home](assets/factbyte-home.jpg) | ![FactByte HQ](assets/factbyte-hq.jpg) |

---

## What is FactByte?

**FactByte** is an open, local-first web application that combines two everyday needs for developers, students, and tech researchers into one clean interface:

1. **All-Technology Research Agent** — Ask any question across Computer Science, IT, Software Engineering, Cloud, DevOps, Cybersecurity, Databases, Networking, Hardware, Blockchain, or AI/ML. FactByte breaks your question into sub-queries, searches **DuckDuckGo** and **arXiv** in parallel, reads sources, and streams a structured report with clickable citations.
2. **Free Local AI Verifier (Photo, Video & Text)** — Check whether an image, video, or piece of text/prompt output shows signs of being **AI-generated** or **real/human-written**, using **zero paid APIs**.

Built with a calm editorial design system (**Soft White `#E8E9DF` · Sage Green `#A9B887` · Deep Olive `#2E3D28`**), complete with:
- An **interactive pixel-art companion** on the home screen whose head and sunglasses track your mouse cursor.
- A live **`FACTBYTE HQ` animated pixel-art building** that visualizes multi-stage research progress (`PLAN` → `SEARCH` → `READ` → `WRITE`) while sources are gathered.
- A **first-open API key popup** and **Settings → API Keys** tab where users can plug in a **free Google Gemini key** (or optional OpenAI / Tavily keys for premium research).

---

## Key Features

### 1. Deep Tech Research (`/`)
- Covers **every technology domain** — CS, IT, Web/Mobile, Cloud/Kubernetes, Cybersecurity, Data Engineering, Hardware, AI/ML, and more.
- Uses **Google Gemini 2.5 Flash (Free Tier)** via `langchain-google-genai` (also supports local **Ollama** or optional **OpenAI**).
- Free web & academic paper retrieval using **DuckDuckGo (`ddgs`)** and **arXiv**.
- Real-time streaming reports over WebSocket (`/ws`) with inline citations, sources sidebar, follow-up Q&A chat, and local **Archive** (`/archive`).

### 2. Photo & Video AI Verifier (`/verify` → Photo & Video)
Supports images (`.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tiff`) and videos (`.mp4`, `.mov`, `.webm`, `.avi`, `.mkv`) up to **50 MB** with automatic temp-file cleanup. Uses **5 free local analysis layers**:
1. **Metadata / EXIF / XMP / C2PA Signature Scan** — Detects AI tool markers (`Midjourney`, `DALL·E`, `Stable Diffusion`, `ComfyUI`, `Firefly`, `Imagen`, `Veo`, `Sora`, `Runway`, `Kling`, `FLUX`, `trainedAlgorithmicMedia`, etc.).
2. **Camera EXIF Forensics** — Checks authentic camera tags (`Make`, `Model`, `ExposureTime`, `FNumber`, `ISO`, `LensModel`).
3. **Error Level Analysis (ELA)** — Measures JPEG re-compression error uniformity via Pillow.
4. **NumPy Signal Analysis** — Evaluates high-frequency Laplacian noise residuals for unnatural smoothness.
5. **OpenCV Video Frame Sampling + Optional HuggingFace Local ML** — Extracts up to 8 evenly spaced keyframes per video and runs the free offline ViT classifier (`umm-maybe/AI-image-detector`) when `torch`/`transformers` are installed.

### 3. AI vs. Human Text / Prompt Detector (`/verify` → Text / Prompt)
Paste any article, essay, email, or prompt response to get an instant **AI-Written %** vs. **Human-Written %** estimate:
- **Burstiness (CV)** — Sentence-length variation rhythm.
- **Lexical Diversity** — Unique word ratio and repetition patterns.
- **AI Phrasing Scanner** — Detects over-represented LLM transition clichés.
- **Style & Structure Signals** — Natural contractions, em-dash density, and repeated sentence starters.
- Optional opt-in local HuggingFace text classifier (`ENABLE_HF_TEXT_DETECTOR=true`).

> **Note:** Both verifiers provide *probabilistic forensic signals*, not 100% legal proof. Social media platforms often strip EXIF metadata, and formal human prose can sometimes resemble AI text.

### 4. Built-in API Key Management
- On first visit (when no key is configured), a small **Welcome Popup** guides users to grab a **FREE Gemini API key** from [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) in 30 seconds.
- Users can switch between **Gemini (Free)** and **OpenAI (Premium)** anytime under **Settings → API Keys**, and optionally add a **Tavily Search key**.
- Keys are stored strictly in your local `.env` file (ignored by `.gitignore`). The `GET /api/config/keys` endpoint only returns boolean status flags (`true`/`false`), never raw keys.
- The **Photo/Video & Text AI Verifier** works with **zero API keys**.

---

## Architecture

```text
FactByte/
├── backend/
│   └── server/
│       ├── app.py               # FastAPI server, CORS, WebSocket & REST routes
│       ├── media_detector.py    # 5-layer free local Photo/Video AI verifier
│       ├── text_detector.py     # Free local AI vs. Human text detector
│       ├── websocket_manager.py # Live streaming research handler
│       ├── report_store.py      # Local report archive persistence
│       └── server_utils.py      # File upload & error helpers
├── factbyte_core/               # Core research engine (plan → search → scrape → write)
│   ├── agent.py
│   ├── retrievers/              # DuckDuckGo, arXiv, optional Tavily
│   ├── scraper/                 # BeautifulSoup4 & pypdf extractors
│   ├── llm_provider/            # Gemini, Ollama, OpenAI, LiteLLM wrappers
│   └── skills/                  # Researcher, writer, curator, context manager
├── frontend/nextjs/             # Next.js 14 + React 18 + TypeScript + Tailwind UI
│   ├── app/(gr)/
│   │   ├── page.tsx             # Home — Tech Research + MouseRobot companion
│   │   ├── verify/page.tsx      # /verify — Photo/Video & Text AI Verifier
│   │   ├── archive/page.tsx     # /archive — Saved reports history
│   │   ├── research/[id]/       # Live streaming report + FACTBYTE HQ animation
│   │   └── _components/         # HomeScreen, VerifyScreen, ResearchHQ, MouseRobot, Settings, ApiKeyModal
│   └── public/favicon.svg       # Custom geometric FactByte icon
├── .env.example                 # Example environment template
├── requirements.txt             # Minimal free Python dependencies
└── .gitignore                   # Protects .env, data/, outputs/, node_modules/
```

---

## Quick Start

### Prerequisites
- **Python 3.10+** (tested on Python 3.13)
- **Node.js 18+** & `npm`
- A free [Google Gemini API key](https://aistudio.google.com/app/apikey) *(only needed for Research; AI Verifier works without any key)*

### 1. Clone the repository
```powershell
git clone https://github.com/vishvam26/FactByte.git
cd FactByte
```

### 2. Backend Setup (FastAPI — Port 8000)
```powershell
pip install -r requirements.txt
pip install langchain-google-genai
python -m uvicorn backend.server.app:app --reload --reload-dir backend --reload-dir factbyte_core --port 8000
```

### 3. Frontend Setup (Next.js — Port 3001)
Open a second terminal:
```powershell
cd frontend/nextjs
npm install
npm run dev -- -p 3001
```

### 4. Open in Browser
- **Tech Research:** `http://localhost:3001`
- **AI Verifier (Photo/Video & Text):** `http://localhost:3001/verify`
- **Archive:** `http://localhost:3001/archive`
- **API Health Check:** `http://localhost:8000/`

On first launch, paste your free Gemini key in the popup (or in **Settings → API Keys**).

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Backend health check & endpoint directory |
| `WS` | `/ws` | Real-time streaming research WebSocket |
| `GET` | `/api/config/keys` | Masked boolean status of configured API keys |
| `POST` | `/api/config/keys` | Save API keys to local `.env` & apply immediately |
| `GET` | `/api/detect-media/status` | Check which free local media-detection layers are active |
| `POST` | `/api/detect-media` | Analyze uploaded image or video for AI-generated signals |
| `POST` | `/api/detect-text` | Estimate AI-written vs. human-written % for pasted text |
| `GET/POST/DELETE` | `/api/reports` | Manage locally saved research reports |
| `POST` | `/api/chat` | Follow-up Q&A chat on any completed research report |

---

## Environment Variables (`.env`)

```env
# Free Google Gemini key (https://aistudio.google.com/app/apikey)
GOOGLE_API_KEY=

# Default free-tier models
FAST_LLM=google_genai:gemini-2.5-flash
SMART_LLM=google_genai:gemini-2.5-flash
STRATEGIC_LLM=google_genai:gemini-2.5-flash

# Free web & CS/tech paper retrievers
RETRIEVER=duckduckgo,arxiv

# Free local photo/video AI detector model
MEDIA_DETECTOR_MODEL=umm-maybe/AI-image-detector

# Optional premium keys
# OPENAI_API_KEY=
# TAVILY_API_KEY=

# Optional local documents folder
DOC_PATH=./my-docs
```

---

## Security & Privacy
- `.env`, `data/`, `outputs/`, `my-docs/`, `logs/`, `node_modules/`, and `.next/` are all excluded via `.gitignore`.
- Uploaded photos and videos for verification are analyzed locally and **deleted immediately** after processing.
- API keys entered in the UI are saved only to your local machine's `.env` file and are never sent back in plaintext API responses.

---

## License

This project is licensed under the **Apache License 2.0** — see the [LICENSE](LICENSE) file for details.
