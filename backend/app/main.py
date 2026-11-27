import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import database
from .llm_service import llm_service
from .schemas import (
    AiSettingsUpdateRequest,
    NpcChatRequest,
    NpcChatResponse,
    QuestActionRequest,
    SavePayload,
)


def resolve_frontend_dist() -> Optional[Path]:
    """
    Locates the compiled React/Vite bundle:
    1) Inside PyInstaller bundle (_MEIPASS/frontend_dist)
    2) Local workspace frontend/dist (for local desktop launcher or production serving)
    """
    candidates = []
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        candidates.append(Path(meipass) / "frontend_dist")
    repo_root = Path(__file__).resolve().parent.parent.parent
    candidates.append(repo_root / "frontend" / "dist")

    for c in candidates:
        if (c / "index.html").is_file():
            return c
    return None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    database.init_db()
    yield


app = FastAPI(
    title="짭이플스토리 Backend API",
    description="20직업 2D 횡스크롤 액션 RPG · 혜자 큐브 · AI NPC & 동적 퀘스트 + SQLite 영속화",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return llm_service.get_health_status()


@app.get("/api/settings")
def get_settings():
    return llm_service.get_public_settings()


@app.post("/api/settings")
def update_settings(req: AiSettingsUpdateRequest):
    return llm_service.update_settings(req)


@app.post("/api/save")
def save_character(payload: SavePayload):
    saved_at = database.upsert_save(
        player_id=payload.player_id,
        player_name=payload.player_name,
        job_id=payload.job_id,
        level=payload.level,
        save_data=payload.model_dump(),
    )
    return {"ok": True, "player_id": payload.player_id, "saved_at": saved_at}


@app.get("/api/save/{player_id}")
def load_character(player_id: str):
    record = database.load_save(player_id)
    if not record:
        raise HTTPException(status_code=404, detail="Saved character not found")
    return {"ok": True, **record}


@app.post("/api/npc/chat", response_model=NpcChatResponse)
def chat_with_npc(request: NpcChatRequest):
    response = llm_service.chat(request)
    database.log_npc_chat(
        player_id=request.player_context.player_id,
        npc_id=request.npc_id,
        user_message=request.user_message,
        npc_reply=response.dialogue,
        provider=response.provider,
    )
    return response


@app.post("/api/quests/accept")
def accept_quest(req: QuestActionRequest):
    updated_at = database.upsert_quest(req.player_id, req.quest, status="active")
    return {"ok": True, "status": "active", "updated_at": updated_at}


@app.post("/api/quests/complete")
def complete_quest(req: QuestActionRequest):
    updated_at = database.upsert_quest(req.player_id, req.quest, status="claimed")
    return {"ok": True, "status": "claimed", "updated_at": updated_at}


@app.get("/api/quests/{player_id}")
def get_player_quests(player_id: str):
    return {"ok": True, "quests": database.list_quests(player_id)}


# ====== Serve bundled frontend SPA for standalone Desktop App (.exe) ======
_FRONTEND_DIST = resolve_frontend_dist()
if _FRONTEND_DIST is not None:
    _assets_dir = _FRONTEND_DIST / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target = _FRONTEND_DIST / full_path
        if full_path and target.is_file():
            return FileResponse(str(target))
        return FileResponse(str(_FRONTEND_DIST / "index.html"))
