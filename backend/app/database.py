import json
import os
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


def get_app_data_dir() -> Path:
    """
    Returns a persistent writable directory for SQLite DB & user AI settings.
    - Frozen PyInstaller .exe: %LOCALAPPDATA%/JjapleStory (persists across launches!)
    - Dev mode: backend/ directory
    """
    env_dir = os.getenv("JJAPLE_DATA_DIR")
    if env_dir:
        base = Path(env_dir)
    elif getattr(sys, "frozen", False):
        local_app = os.getenv("LOCALAPPDATA") or os.getenv("XDG_DATA_HOME")
        base = (Path(local_app) if local_app else Path.home()) / "JjapleStory"
    else:
        base = Path(__file__).resolve().parent.parent
    base.mkdir(parents=True, exist_ok=True)
    return base


def get_db_path() -> Path:
    env_path = os.getenv("JJAPLE_DB_PATH")
    if env_path:
        return Path(env_path)
    return get_app_data_dir() / "jjaple_story.db"


def get_settings_path() -> Path:
    return get_app_data_dir() / "ai_settings.json"


def get_connection() -> sqlite3.Connection:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS player_saves (
                player_id TEXT PRIMARY KEY,
                player_name TEXT NOT NULL,
                job_id TEXT NOT NULL,
                level INTEGER NOT NULL,
                save_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS quest_logs (
                quest_id TEXT PRIMARY KEY,
                player_id TEXT NOT NULL,
                npc_id TEXT NOT NULL,
                title TEXT NOT NULL,
                status TEXT NOT NULL,
                quest_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS npc_chat_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                player_id TEXT NOT NULL,
                npc_id TEXT NOT NULL,
                user_message TEXT NOT NULL,
                npc_reply TEXT NOT NULL,
                provider TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def upsert_save(player_id: str, player_name: str, job_id: str, level: int, save_data: Dict[str, Any]) -> str:
    now = datetime.now(timezone.utc).isoformat()
    payload_str = json.dumps(save_data, ensure_ascii=False)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO player_saves (player_id, player_name, job_id, level, save_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(player_id) DO UPDATE SET
                player_name = excluded.player_name,
                job_id = excluded.job_id,
                level = excluded.level,
                save_json = excluded.save_json,
                updated_at = excluded.updated_at
            """,
            (player_id, player_name, job_id, level, payload_str, now),
        )
        conn.commit()
    return now


def load_save(player_id: str) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT save_json, updated_at FROM player_saves WHERE player_id = ?",
            (player_id,),
        ).fetchone()
        if not row:
            return None
        return {
            "save_data": json.loads(row["save_json"]),
            "updated_at": row["updated_at"],
        }


def upsert_quest(player_id: str, quest: Dict[str, Any], status: str) -> str:
    now = datetime.now(timezone.utc).isoformat()
    quest_id = str(quest.get("id", f"q_{now}"))
    npc_id = str(quest.get("npcId", "guildmaster_aria"))
    title = str(quest.get("title", "동적 퀘스트"))
    quest_copy = dict(quest)
    quest_copy["status"] = status
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO quest_logs (quest_id, player_id, npc_id, title, status, quest_json, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(quest_id) DO UPDATE SET
                status = excluded.status,
                quest_json = excluded.quest_json,
                updated_at = excluded.updated_at
            """,
            (quest_id, player_id, npc_id, title, status, json.dumps(quest_copy, ensure_ascii=False), now),
        )
        conn.commit()
    return now


def list_quests(player_id: str) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT quest_json FROM quest_logs WHERE player_id = ? ORDER BY updated_at DESC LIMIT 30",
            (player_id,),
        ).fetchall()
        return [json.loads(r["quest_json"]) for r in rows]


def log_npc_chat(player_id: str, npc_id: str, user_message: str, npc_reply: str, provider: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO npc_chat_logs (player_id, npc_id, user_message, npc_reply, provider, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (player_id, npc_id, user_message, npc_reply, provider, now),
        )
        conn.commit()
