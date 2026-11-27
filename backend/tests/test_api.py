import os
from pathlib import Path

from fastapi.testclient import TestClient


def make_client(tmp_path: Path) -> TestClient:
    os.environ["JJAPLE_DB_PATH"] = str(tmp_path / "test_jjaple.db")
    os.environ["LLM_PROVIDER"] = "fallback"  # Deterministic fast unit test
    from app.database import init_db
    from app.llm_service import llm_service
    from app.main import app

    llm_service.provider_mode = "fallback"
    init_db()
    return TestClient(app)


def test_health_endpoint(tmp_path: Path):
    client = make_client(tmp_path)
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "active_provider" in body


def test_sqlite_save_and_load_with_legendary_potentials(tmp_path: Path):
    client = make_client(tmp_path)
    payload = {
        "player_id": "tester_01",
        "player_name": "네온닌자",
        "job_id": "cyber_ninja",
        "level": 24,
        "exp": 450,
        "exp_to_next": 1200,
        "hp": 2400,
        "mp": 800,
        "stat_points": 5,
        "stats": {"STR": 10, "DEX": 10, "INT": 10, "LUK": 145},
        "gold": 125000,
        "cubes": 42,
        "hp_potions": 20,
        "mp_potions": 15,
        "current_map": "abyss",
        "equipped": {
            "weapon": {
                "uid": "wpn_leg_1",
                "templateId": "wpn_balrog",
                "name": "제네시스 크림슨 무기",
                "slot": "weapon",
                "levelReq": 18,
                "baseAtk": 240,
                "baseMainStat": 80,
                "baseHp": 420,
                "grade": "legendary",
                "pityCount": 0,
                "iconColor": "#ef4444",
                "potentials": [
                    {"stat": "atkPct", "value": 24, "label": "공격력 +24%", "isPrime": True},
                    {"stat": "bossDmgPct", "value": 45, "label": "보스 데미지 +45%", "isPrime": True},
                    {"stat": "critDmg", "value": 26, "label": "크리티컬 데미지 +26%", "isPrime": True},
                ],
            }
        },
        "inventory": [],
        "quests": [],
        "total_kills": 88,
        "cubes_used": 17,
    }

    save_res = client.post("/api/save", json=payload)
    assert save_res.status_code == 200
    assert save_res.json()["ok"] is True

    load_res = client.get("/api/save/tester_01")
    assert load_res.status_code == 200
    loaded = load_res.json()["save_data"]
    assert loaded["player_name"] == "네온닌자"
    assert loaded["job_id"] == "cyber_ninja"
    assert loaded["equipped"]["weapon"]["grade"] == "legendary"
    assert len(loaded["equipped"]["weapon"]["potentials"]) == 3
    assert loaded["equipped"]["weapon"]["potentials"][0]["value"] == 24


def test_ai_npc_context_and_dynamic_quest_lifecycle(tmp_path: Path):
    client = make_client(tmp_path)
    chat_req = {
        "npc_id": "blacksmith_vulcan",
        "user_message": "제 사이버 닌자 무기 평가랑 맞춤 퀘스트 주세요!",
        "request_quest": True,
        "player_context": {
            "player_id": "tester_01",
            "player_name": "네온닌자",
            "job_id": "cyber_ninja",
            "job_name": "사이버 닌자",
            "job_branch": "도적/특수",
            "main_stat": "LUK",
            "level": 20,
            "combat_power": 18500,
            "current_map": "town",
            "gold": 5000,
            "cubes": 12,
            "total_kills": 30,
            "equipped": {
                "weapon": {
                    "uid": "wpn_1",
                    "templateId": "wpn_abyss",
                    "name": "아케인 셰이드 무기",
                    "slot": "weapon",
                    "grade": "unique",
                    "potentials": [
                        {"stat": "atkPct", "value": 15, "label": "공격력 +15%", "isPrime": True}
                    ],
                }
            },
            "active_quest_titles": [],
        },
    }

    res = client.post("/api/npc/chat", json=chat_req)
    assert res.status_code == 200
    data = res.json()
    assert data["npc_name"] == "대장장이 볼칸"
    assert "사이버 닌자" in data["dialogue"]
    assert "아케인 셰이드 무기" in data["dialogue"]
    assert data["offered_quest"] is not None
    assert data["offered_quest"]["reward_cubes"] >= 5

    # Accept & Complete quest in SQLite
    quest_obj = {
        "id": data["offered_quest"]["id"],
        "npcId": "blacksmith_vulcan",
        "title": data["offered_quest"]["title"],
    }
    acc = client.post("/api/quests/accept", json={"player_id": "tester_01", "quest": quest_obj})
    assert acc.status_code == 200
    comp = client.post("/api/quests/complete", json={"player_id": "tester_01", "quest": quest_obj})
    assert comp.status_code == 200

    listed = client.get("/api/quests/tester_01").json()["quests"]
    assert len(listed) == 1
    assert listed[0]["status"] == "claimed"


def test_ai_settings_persistence(tmp_path: Path):
    os.environ["JJAPLE_DATA_DIR"] = str(tmp_path)
    client = make_client(tmp_path)

    res = client.post(
        "/api/settings",
        json={
            "provider_mode": "auto",
            "gemini_api_key": "AIzaTestFakeKey12345678",
            "gemini_model": "gemini-4-hydrogen",
            "ollama_base_url": "http://127.0.0.1:11434",
            "ollama_model": "",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["has_gemini_key"] is True
    assert body["gemini_key_masked"] == "AIza...5678"
    assert (tmp_path / "ai_settings.json").exists()

    # Clear key cleanly
    res2 = client.post(
        "/api/settings",
        json={
            "provider_mode": "fallback",
            "gemini_api_key": "",
            "gemini_model": "gemini-4-hydrogen",
            "ollama_base_url": "http://127.0.0.1:11434",
            "ollama_model": "",
        },
    )
    assert res2.status_code == 200
    assert res2.json()["has_gemini_key"] is False

