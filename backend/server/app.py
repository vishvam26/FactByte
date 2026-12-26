import json
import os
from typing import Dict, List, Any
import time
import logging
import sys
import warnings
from pathlib import Path
from dotenv import load_dotenv

# Always load project-root .env before importing factbyte_core / config modules
load_dotenv(Path(__file__).resolve().parents[2] / ".env", override=True)

# Suppress Pydantic V2 migration warnings
warnings.filterwarnings("ignore", message="Valid config keys have changed in V2")
warnings.filterwarnings("ignore", category=UserWarning, module="pydantic")

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect, File, UploadFile, BackgroundTasks, HTTPException
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse, HTMLResponse
from pydantic import BaseModel, ConfigDict

# Add the parent directory to sys.path to make sure we can import from server
sys.path.insert(0, os.path.abspath(os.path.dirname(os.path.dirname(__file__))))

from server.websocket_manager import WebSocketManager
from server.server_utils import (
    get_config_dict, unique_task_filename,
    update_environment_variables, handle_file_upload, handle_file_deletion,
    handle_websocket_communication
)
from server.agent_discovery import build_agent_discovery_document
from server.ws_security import is_ws_origin_allowed

from server.websocket_manager import run_agent
from utils import write_md_to_word, write_md_to_pdf
from factbyte_core.utils.enum import Tone
from chat.chat import ChatAgentWithMemory

from server.report_store import ReportStore
from server.startup_checks import warn_about_missing_api_keys
from server.media_detector import (
    IMAGE_EXTENSIONS,
    VIDEO_EXTENSIONS,
    analyze_media_file,
    get_detector_status,
)
from server.text_detector import analyze_text
import tempfile
import shutil

# MongoDB services removed - no database persistence needed

# Setup logging
logger = logging.getLogger(__name__)

# Don't override parent logger settings
logger.propagate = True

# Silence uvicorn reload logs
logging.getLogger("uvicorn.supervisors.ChangeReload").setLevel(logging.WARNING)

# Models


class ResearchRequest(BaseModel):
    task: str
    report_type: str
    report_source: str
    tone: str
    headers: dict | None = None
    repo_name: str
    branch_name: str
    generate_in_background: bool = True


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="allow")  # Allow extra fields in the request
    
    report: str
    messages: List[Dict[str, Any]]


class TextDetectRequest(BaseModel):
    text: str


class ApiKeysRequest(BaseModel):
    google_api_key: str | None = None
    openai_api_key: str | None = None
    tavily_api_key: str | None = None
    provider: str = "gemini"  # "gemini" (free default) or "openai" (premium)


def _env_file_path() -> Path:
    return Path(__file__).resolve().parents[2] / ".env"


def _read_env_dict() -> Dict[str, str]:
    env_path = _env_file_path()
    data: Dict[str, str] = {}
    if not env_path.exists():
        return data
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        data[k.strip()] = v.strip()
    return data


def _write_env_dict(updates: Dict[str, str]) -> None:
    env_path = _env_file_path()
    data = _read_env_dict()
    for k, v in updates.items():
        data[k] = v
        os.environ[k] = v
    lines = ["# FactByte — Local Environment Configuration (DO NOT COMMIT .env TO GITHUB)"]
    for k, v in data.items():
        lines.append(f"{k}={v}")
    env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    os.makedirs("outputs", exist_ok=True)
    app.mount("/outputs", StaticFiles(directory="outputs"), name="outputs")
    
    # Mount frontend static files
    frontend_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend")
    if os.path.exists(frontend_path):
        app.mount("/site", StaticFiles(directory=frontend_path), name="frontend")
        logger.debug(f"Frontend mounted from: {frontend_path}")
        
        # Also mount the static directory directly for assets referenced as /static/
        static_path = os.path.join(frontend_path, "static")
        if os.path.exists(static_path):
            app.mount("/static", StaticFiles(directory=static_path), name="static")
            logger.debug(f"Static assets mounted from: {static_path}")
    else:
        logger.warning(f"Frontend directory not found: {frontend_path}")
    
    warn_about_missing_api_keys()
    logger.info("FactByte API ready - local mode (no database persistence)")
    yield
    # Shutdown
    logger.info("Research API shutting down")

# App initialization
app = FastAPI(lifespan=lifespan)

# Configure allowed origins for CORS
allowed_origins_env = os.getenv("CORS_ALLOW_ORIGINS")
ALLOWED_ORIGINS = (
    [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
    if allowed_origins_env
    else [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "https://factbyte.vercel.app",
    ]
)

# Standard JSON response - no custom MongoDB encoding needed

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Use default JSON response class

# Mount static files for frontend
# Get the absolute path to the frontend directory
frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "frontend"))

# Mount static directories
app.mount("/static", StaticFiles(directory=os.path.join(frontend_dir, "static")), name="static")
app.mount("/site", StaticFiles(directory=frontend_dir), name="site")

# WebSocket manager
manager = WebSocketManager()

report_store = ReportStore(Path(os.getenv('REPORT_STORE_PATH', os.path.join('data', 'reports.json'))))

# Constants
DOC_PATH = os.getenv("DOC_PATH", "./my-docs")

# Startup event


# Lifespan events now handled in the lifespan context manager above


# Routes
@app.get("/")
async def api_root():
    """Health/info endpoint for the FactByte API."""
    return {
        "service": "FactByte API — Tech Research & AI Verifier",
        "status": "ok",
        "mode": "free_local",
        "frontend_url": "http://localhost:3001",
        "endpoints": {
            "media_status": "/api/detect-media/status",
            "media_detect": "/api/detect-media",
            "text_detect": "/api/detect-text",
            "research_ws": "/ws",
            "reports": "/api/reports",
        },
    }


@app.get("/.well-known/agent-discovery.json")
async def agent_discovery(request: Request):
    """Advertise FactByte services via the Agent Discovery Protocol."""
    origin = str(request.base_url).rstrip("/")
    domain = request.url.hostname or request.headers.get("host", "")
    contact = os.getenv("AGENT_DISCOVERY_CONTACT")

    document = build_agent_discovery_document(origin=origin, domain=domain, contact=contact)
    response = JSONResponse(content=document)
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response

@app.get("/report/{research_id}")
async def read_report(request: Request, research_id: str):
    docx_path = os.path.join('outputs', f"{research_id}.docx")
    if not os.path.exists(docx_path):
        return {"message": "Report not found."}
    return FileResponse(docx_path)


# Simplified API routes - no database persistence
@app.get("/api/reports")
async def get_all_reports(report_ids: str = None):
    report_ids_list = report_ids.split(",") if report_ids else None
    reports = await report_store.list_reports(report_ids_list)
    return {"reports": reports}


@app.get("/api/reports/{research_id}")
async def get_report_by_id(research_id: str):
    report = await report_store.get_report(research_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"report": report}


@app.post("/api/reports")
async def create_or_update_report(request: Request):
    try:
        data = await request.json()
        research_id = data.get("id", "temp_id")

        now_ms = int(time.time() * 1000)
        existing = await report_store.get_report(research_id)
        incoming_timestamp = data.get("timestamp")
        timestamp = incoming_timestamp if isinstance(incoming_timestamp, int) else now_ms
        if existing and isinstance(existing.get("timestamp"), int):
            timestamp = max(timestamp, existing["timestamp"])

        report = {
            "id": research_id,
            "question": data.get("question"),
            "answer": data.get("answer"),
            "orderedData": data.get("orderedData") or [],
            "chatMessages": data.get("chatMessages") or [],
            "timestamp": timestamp,
        }
        if isinstance(data.get("brief"), dict):
            report["brief"] = data["brief"]

        await report_store.upsert_report(research_id, report)
        return {"success": True, "id": research_id}
    except Exception as e:
        logger.error(f"Error processing report creation: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.put("/api/reports/{research_id}")
async def update_report(research_id: str, request: Request):
    existing = await report_store.get_report(research_id)
    if existing is None:
        raise HTTPException(status_code=404, detail="Report not found")

    data = await request.json()
    now_ms = int(time.time() * 1000)

    updated = {
        **existing,
        **{k: v for k, v in data.items() if v is not None},
        "id": research_id,
        "timestamp": now_ms,
    }

    await report_store.upsert_report(research_id, updated)
    return {"success": True, "id": research_id}


@app.delete("/api/reports/{research_id}")
async def delete_report(research_id: str):
    existed = await report_store.delete_report(research_id)
    if not existed:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"success": True}


@app.get("/api/reports/{research_id}/chat")
async def get_report_chat(research_id: str):
    report = await report_store.get_report(research_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return {"chatMessages": report.get("chatMessages") or []}


@app.post("/api/reports/{research_id}/chat")
async def research_report_chat(research_id: str, request: Request):
    """Chat against a stored report: LLM reply + persist user/assistant messages."""
    report = await report_store.get_report(research_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Report not found")

    try:
        data = await request.json()
    except Exception:
        data = {}
    if not isinstance(data, dict):
        data = {}

    # Accept either a bare chat message object or {messages, report, message}
    incoming_messages = data.get("messages")
    if not isinstance(incoming_messages, list):
        if any(key in data for key in ("role", "content")):
            incoming_messages = [data]
        elif isinstance(data.get("message"), dict):
            incoming_messages = [data["message"]]
        else:
            incoming_messages = []

    report_text = data.get("report") or report.get("answer") or ""
    history = report.get("chatMessages") or []
    if not isinstance(history, list):
        history = []

    messages_for_llm = list(history)
    for msg in incoming_messages:
        if isinstance(msg, dict):
            messages_for_llm.append(msg)

    try:
        chat_agent = ChatAgentWithMemory(
            report=report_text if isinstance(report_text, str) else str(report_text),
            config_path="default",
            headers=None,
        )
        response_content, tool_calls_metadata = await chat_agent.chat(messages_for_llm, None)
    except Exception as e:
        logger.error(f"Error in research report chat: {str(e)}", exc_info=True)
        return {"error": str(e)}

    now_ms = int(time.time() * 1000)
    response_message = {
        "role": "assistant",
        "content": response_content,
        "timestamp": now_ms,
        "metadata": {"tool_calls": tool_calls_metadata} if tool_calls_metadata else None,
    }

    new_chat = list(history)
    for msg in incoming_messages:
        if isinstance(msg, dict):
            new_chat.append(msg)
    new_chat.append(response_message)

    updated = {
        **report,
        "chatMessages": new_chat,
        "timestamp": now_ms,
    }
    await report_store.upsert_report(research_id, updated)
    return {"success": True, "id": research_id, "response": response_message}




async def write_report(research_request: ResearchRequest, research_id: str = None):
    report_information = await run_agent(
        task=research_request.task,
        report_type=research_request.report_type,
        report_source=research_request.report_source,
        source_urls=[],
        document_urls=[],
        tone=Tone[research_request.tone],
        websocket=None,
        stream_output=None,
        headers=research_request.headers,
        query_domains=[],
        config_path="",
        return_researcher=True
    )

    # multi_agents returns a bare report string; the other types return (report, researcher). :-)
    if isinstance(report_information, tuple):
        report, researcher = report_information
    else:
        report, researcher = report_information, None

    docx_path = await write_md_to_word(report, research_id)
    pdf_path = await write_md_to_pdf(report, research_id)
    if researcher is not None:
        response = {
            "research_id": research_id,
            "research_information": {
                "source_urls": researcher.get_source_urls(),
                "research_costs": researcher.get_costs(),
                "visited_urls": list(researcher.visited_urls),
                "research_images": researcher.get_research_images(),
                # "research_sources": researcher.get_research_sources(),  # Raw content of sources may be very large
            },
            "report": report,
            "docx_path": docx_path,
            "pdf_path": pdf_path
        }
    else:
        response = { "research_id": research_id, "report": report, "docx_path": docx_path, "pdf_path": pdf_path }

    return response

@app.post("/report/")
async def generate_report(research_request: ResearchRequest, background_tasks: BackgroundTasks):
    research_id = unique_task_filename(research_request.task)

    if research_request.generate_in_background:
        background_tasks.add_task(write_report, research_request=research_request, research_id=research_id)
        return {"message": "Your report is being generated in the background. Please check back later.",
                "research_id": research_id}
    else:
        response = await write_report(research_request, research_id)
        return response


@app.get("/files/")
async def list_files():
    if not os.path.exists(DOC_PATH):
        os.makedirs(DOC_PATH, exist_ok=True)
    files = os.listdir(DOC_PATH)
    print(f"Files in {DOC_PATH}: {files}")
    return {"files": files}


@app.post("/upload/")
async def upload_file(file: UploadFile = File(...)):
    return await handle_file_upload(file, DOC_PATH)


@app.delete("/files/{filename}")
async def delete_file(filename: str):
    return await handle_file_deletion(filename, DOC_PATH)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    # CORS does not cover WebSockets, so check the browser-supplied Origin here.
    origin = websocket.headers.get("origin")
    if not is_ws_origin_allowed(origin, ALLOWED_ORIGINS):
        logger.warning("Rejected WebSocket from origin %r; add it to ALLOWED_WS_ORIGINS to allow it", origin)
        await websocket.close(code=1008)
        return
    await manager.connect(websocket)
    try:
        await handle_websocket_communication(websocket, manager)
    except WebSocketDisconnect as e:
        logger.info(f"WebSocket disconnected with code {e.code} and reason: '{e.reason}'")
    except Exception as e:
        logger.error(f"Unexpected WebSocket error: {str(e)}")
    finally:
        # Release the connection's queue and sender task however the loop ended.
        await manager.disconnect(websocket)

@app.post("/api/chat")
async def chat(chat_request: ChatRequest):
    """Process a chat request with a report and message history.

    Args:
        chat_request: ChatRequest object containing report text and message history

    Returns:
        JSON response with the assistant's message and any tool usage metadata
    """
    try:
        logger.info(f"Received chat request with {len(chat_request.messages)} messages")

        # Create chat agent with the report
        chat_agent = ChatAgentWithMemory(
            report=chat_request.report,
            config_path="default",
            headers=None
        )

        # Process the chat and get response with metadata
        response_content, tool_calls_metadata = await chat_agent.chat(chat_request.messages, None)
        logger.info(f"response_content: {response_content}")
        logger.info(f"Got chat response of length: {len(response_content) if response_content else 0}")
        
        if tool_calls_metadata:
            logger.info(f"Tool calls used: {json.dumps(tool_calls_metadata)}")

        # Format response as a ChatMessage object with role, content, timestamp and metadata
        response_message = {
            "role": "assistant",
            "content": response_content,
            "timestamp": int(time.time() * 1000),  # Current time in milliseconds
            "metadata": {
                "tool_calls": tool_calls_metadata
            } if tool_calls_metadata else None
        }

        logger.info(f"Returning formatted response: {json.dumps(response_message)[:100]}...")
        return {"response": response_message}
    except Exception as e:
        logger.error(f"Error processing chat request: {str(e)}", exc_info=True)
        return {"error": str(e)}


# --- Free Local AI-Generated vs Real Media Verifier ---

MAX_MEDIA_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB


@app.get("/api/detect-media/status")
async def detect_media_status():
    """Return which free local media-detection layers are currently available."""
    return get_detector_status()


@app.post("/api/detect-media")
async def detect_media(file: UploadFile = File(...)):
    """Analyze an uploaded image or video for AI-generated vs. real signals (100% free/local)."""
    filename = file.filename or "upload"
    ext = Path(filename).suffix.lower()
    if ext not in IMAGE_EXTENSIONS and ext not in VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Unsupported file type '{ext}'. "
                f"Allowed images: {sorted(IMAGE_EXTENSIONS)}; videos: {sorted(VIDEO_EXTENSIONS)}."
            ),
        )

    temp_path = None
    try:
        size = 0
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            temp_path = tmp.name
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > MAX_MEDIA_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="File is too large. Maximum allowed size is 50 MB.",
                    )
                tmp.write(chunk)

        result = analyze_media_file(temp_path, filename)
        result["file_size_bytes"] = size
        return result
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error(f"Error analyzing uploaded media '{filename}': {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to analyze media: {exc}")
    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


@app.get("/api/config/keys")
async def get_api_keys_status():
    """Return non-sensitive boolean status for configured API keys (never returns raw keys)."""
    has_gemini = bool(os.getenv("GOOGLE_API_KEY", "").strip())
    has_openai = bool(os.getenv("OPENAI_API_KEY", "").strip())
    has_tavily = bool(os.getenv("TAVILY_API_KEY", "").strip())
    fast_llm = os.getenv("FAST_LLM", "google_genai:gemini-2.5-flash")
    provider = "openai" if fast_llm.startswith("openai:") else "gemini"
    return {
        "has_gemini": has_gemini,
        "has_openai": has_openai,
        "has_tavily": has_tavily,
        "configured": has_gemini or has_openai,
        "provider": provider,
        "fast_llm": fast_llm,
        "retriever": os.getenv("RETRIEVER", "duckduckgo,arxiv"),
    }


@app.post("/api/config/keys")
async def save_api_keys(payload: ApiKeysRequest):
    """Save user-provided API keys to local .env and apply immediately in memory."""
    updates: Dict[str, str] = {}
    if payload.google_api_key is not None and payload.google_api_key.strip():
        updates["GOOGLE_API_KEY"] = payload.google_api_key.strip()
    if payload.openai_api_key is not None and payload.openai_api_key.strip():
        updates["OPENAI_API_KEY"] = payload.openai_api_key.strip()
    if payload.tavily_api_key is not None and payload.tavily_api_key.strip():
        updates["TAVILY_API_KEY"] = payload.tavily_api_key.strip()

    provider = payload.provider.lower().strip()
    if provider == "openai":
        if not (updates.get("OPENAI_API_KEY") or os.getenv("OPENAI_API_KEY", "").strip()):
            raise HTTPException(status_code=400, detail="Please enter an OpenAI API key to use OpenAI mode.")
        updates["FAST_LLM"] = "openai:gpt-4o-mini"
        updates["SMART_LLM"] = "openai:gpt-4o-mini"
        updates["STRATEGIC_LLM"] = "openai:gpt-4o-mini"
    else:
        updates["FAST_LLM"] = "google_genai:gemini-2.5-flash"
        updates["SMART_LLM"] = "google_genai:gemini-2.5-flash"
        updates["STRATEGIC_LLM"] = "google_genai:gemini-2.5-flash"

    has_tavily = bool(updates.get("TAVILY_API_KEY") or os.getenv("TAVILY_API_KEY", "").strip())
    updates["RETRIEVER"] = "tavily,arxiv" if has_tavily else "duckduckgo,arxiv"
    updates.setdefault("MEDIA_DETECTOR_MODEL", os.getenv("MEDIA_DETECTOR_MODEL", "umm-maybe/AI-image-detector"))
    updates.setdefault("DOC_PATH", os.getenv("DOC_PATH", "./my-docs"))

    _write_env_dict(updates)
    return await get_api_keys_status()


@app.post("/api/detect-text")
async def detect_text(payload: TextDetectRequest):
    """Analyze pasted text/prompt for AI-written vs. Human-written percentages (100% free/local)."""
    try:
        return analyze_text(payload.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.error(f"Error analyzing text: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to analyze text: {exc}")

