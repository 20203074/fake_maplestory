import json
import os
import random
import uuid
from typing import Dict, List, Optional, Tuple

import httpx

from .database import get_app_data_dir, get_settings_path
from .schemas import (
    AiSettingsUpdateRequest,
    NpcChatRequest,
    NpcChatResponse,
    OfferedQuestOut,
    PlayerContext,
    StructuredNpcReply,
    StructuredQuestSchema,
)

MONSTER_NAMES: Dict[str, str] = {
    "slime": "초록 슬라임",
    "orange_mushroom": "주황버섯",
    "stump": "다크 스텀프",
    "abyss_knight": "어비스 나이트",
    "shadow_golem": "섀도우 골렘",
    "neon_reaper": "네온 리퍼",
    "crimson_balrog": "[BOSS] 크림슨 발록",
}

GRADE_KR: Dict[str, str] = {
    "rare": "레어",
    "epic": "에픽",
    "unique": "유니크",
    "legendary": "레전드리",
}

NPC_META = {
    "blacksmith_vulcan": {
        "name": "대장장이 볼칸",
        "persona": (
            "너는 메이플 스타일 판타지 마을 '헤네시스 포지 타운'의 열정적인 전설 대장장이 '볼칸'이다. "
            "호탕하고 장인 정신이 넘치는 반말/존대 섞인 호쾌한 말투('호오!', '자네', '~라네!')를 사용한다. "
            "플레이어의 직업과 장착 장비 등급(레어/에픽/유니크/레전드리) 및 잠재능력 3줄(공격력%, 보스 데미지%, 크리티컬 데미지 등)을 "
            "구체적으로 칭찬하거나 더 높은 등급(혜자 큐브 20% 승급/5회 천장)을 권하며, 장비 강화를 위한 수집·토벌 퀘스트를 제안한다."
        ),
    },
    "guildmaster_aria": {
        "name": "길드마스터 아리아",
        "persona": (
            "너는 모험가 길드를 총괄하는 지적이고 따뜻한 길드마스터 '아리아'다. "
            "정중하고 품격 있는 존댓말을 사용하며, 20개 직업의 전투 스타일과 플레이어의 현재 레벨·전투력·장비 잠재능력을 분석해 "
            "초원 사냥터(Lv.1~12), 심연 사냥터(Lv.12~25), 보스 던전 크림슨 발록(Lv.20+) 공략 전략을 제시하고 맞춤 토벌 퀘스트를 발급한다."
        ),
    },
}

JOB_FLAVOR_NOTES: Dict[str, str] = {
    "blade_knight": "창공을 가르는 푸른 검기",
    "berserker": "대지를 찢는 광폭 대검",
    "paladin": "황금빛 성광의 심판",
    "dragon_lancer": "고대 용의 나선 창술",
    "soul_breaker": "영혼 오브를 융합한 검압",
    "pyro_mage": "태양을 태우는 메테오 화염",
    "cryo_mage": "절대영도의 빙결 폭풍",
    "storm_wizard": "전장을 가르는 초고압 뇌격",
    "arcane_sage": "성좌의 룬과 비전 마법",
    "necromancer": "명계의 사령 불꽃",
    "wind_archer": "에메랄드 질풍의 화살비",
    "sniper": "음속을 뚫는 정밀 레일샷",
    "poison_ranger": "전장을 잠식하는 맹독 포자",
    "star_shooter": "은하수의 찬란한 유성우",
    "mecha_gunner": "최첨단 미사일 융단폭격",
    "shadow_assassin": "칠흑 속 초고속 그림자 암살",
    "phantom_thief": "화려한 괴도의 트럼프 카드 폭풍",
    "blood_dancer": "진홍빛 장미 꽃잎 쌍검무",
    "cyber_ninja": "네온 글리치 플라즈마 발도술",
    "chaos_gambler": "운명을 비트는 카오스 777 잭팟",
}


class LlmNpcService:
    def __init__(self) -> None:
        self.ollama_base_url = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
        self.preferred_ollama_model = os.getenv("OLLAMA_MODEL", "")
        self.gemini_model = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen")
        self.provider_mode = os.getenv("LLM_PROVIDER", "auto").lower()
        self.saved_gemini_api_key: str = ""
        self._load_persisted_settings()

    def _load_persisted_settings(self) -> None:
        path = get_settings_path()
        if not path.exists():
            return
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                if data.get("provider_mode") in ("auto", "gemini", "ollama", "fallback"):
                    self.provider_mode = data["provider_mode"]
                if isinstance(data.get("gemini_api_key"), str):
                    self.saved_gemini_api_key = data["gemini_api_key"].strip()
                if isinstance(data.get("gemini_model"), str) and data["gemini_model"].strip():
                    self.gemini_model = data["gemini_model"].strip()
                if isinstance(data.get("ollama_base_url"), str) and data["ollama_base_url"].strip():
                    self.ollama_base_url = data["ollama_base_url"].strip().rstrip("/")
                if isinstance(data.get("ollama_model"), str):
                    self.preferred_ollama_model = data["ollama_model"].strip()
        except Exception:
            pass

    def _save_persisted_settings(self) -> None:
        path = get_settings_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "provider_mode": self.provider_mode,
            "gemini_api_key": self.saved_gemini_api_key,
            "gemini_model": self.gemini_model,
            "ollama_base_url": self.ollama_base_url,
            "ollama_model": self.preferred_ollama_model,
        }
        path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    def _get_gemini_api_key(self) -> Optional[str]:
        if self.saved_gemini_api_key:
            return self.saved_gemini_api_key
        return os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")

    def _mask_key(self, key: Optional[str]) -> Optional[str]:
        if not key:
            return None
        if len(key) <= 8:
            return "****"
        return f"{key[:4]}...{key[-4:]}"

    def list_ollama_models(self) -> List[str]:
        try:
            with httpx.Client(timeout=1.5) as client:
                r = client.get(f"{self.ollama_base_url}/api/tags")
                if r.status_code != 200:
                    return []
                return [m.get("name", "") for m in r.json().get("models", []) if m.get("name")]
        except Exception:
            return []

    def probe_ollama(self) -> Tuple[bool, Optional[str]]:
        models = self.list_ollama_models()
        if not models:
            return False, None
        if self.preferred_ollama_model and self.preferred_ollama_model in models:
            return True, self.preferred_ollama_model
        for candidate in ("qwen2.5-coder:7b", "llama3.2:3b", "qwen2.5-coder:14b", "llama3.2:1b"):
            if candidate in models:
                return True, candidate
        return True, models[0]

    def get_health_status(self) -> Dict[str, object]:
        gemini_ok = bool(self._get_gemini_api_key())
        ollama_ok, ollama_model = self.probe_ollama()

        active = "context-fallback"
        if self.provider_mode == "gemini" and gemini_ok:
            active = f"gemini ({self.gemini_model})"
        elif self.provider_mode == "ollama" and ollama_ok:
            active = f"ollama ({ollama_model})"
        elif self.provider_mode == "auto":
            if gemini_ok:
                active = f"gemini ({self.gemini_model})"
            elif ollama_ok:
                active = f"ollama ({ollama_model})"

        return {
            "status": "ok",
            "active_provider": active,
            "provider_mode": self.provider_mode,
            "ollama_available": ollama_ok,
            "ollama_model": ollama_model,
            "gemini_configured": gemini_ok,
        }

    def get_public_settings(self) -> Dict[str, object]:
        key = self._get_gemini_api_key()
        models = self.list_ollama_models()
        health = self.get_health_status()
        return {
            "provider_mode": self.provider_mode,
            "has_gemini_key": bool(key),
            "gemini_key_masked": self._mask_key(key),
            "gemini_model": self.gemini_model,
            "ollama_base_url": self.ollama_base_url,
            "ollama_model": self.preferred_ollama_model,
            "available_ollama_models": models,
            "data_dir": str(get_app_data_dir()),
            "health": health,
        }

    def update_settings(self, req: AiSettingsUpdateRequest) -> Dict[str, object]:
        self.provider_mode = req.provider_mode
        if req.gemini_api_key is not None:
            self.saved_gemini_api_key = req.gemini_api_key.strip()
        if req.gemini_model.strip():
            self.gemini_model = req.gemini_model.strip()
        if req.ollama_base_url.strip():
            self.ollama_base_url = req.ollama_base_url.strip().rstrip("/")
        self.preferred_ollama_model = req.ollama_model.strip()
        self._save_persisted_settings()
        return self.get_public_settings()

    def _summarize_equipment(self, ctx: PlayerContext) -> str:
        parts = []
        for slot_name, slot_kr in [("weapon", "무기"), ("top", "상의"), ("bottom", "하의"), ("accessory", "장신구")]:
            item = ctx.equipped.get(slot_name)
            if not item:
                parts.append(f"- {slot_kr}: 미장착")
                continue
            grade_kr = GRADE_KR.get(item.grade, item.grade)
            pots = ", ".join(p.label for p in item.potentials) or "잠재능력 없음"
            parts.append(f"- {slot_kr}: [{grade_kr}] {item.name} (잠재: {pots})")
        return "\n".join(parts)

    def _build_prompt(self, req: NpcChatRequest) -> Tuple[str, str]:
        npc = NPC_META[req.npc_id]
        ctx = req.player_context
        gear_text = self._summarize_equipment(ctx)
        quest_instruction = (
            "반드시 플레이어의 현재 레벨과 전투력에 맞는 'offered_quest' 객체를 채워 발급하라."
            if req.request_quest
            else "플레이어가 퀘스트/의뢰/할일을 원하면 'offered_quest'를 생성하고, 단순 잡담이면 null로 두어라."
        )

        system_prompt = (
            f"{npc['persona']}\n"
            "반드시 주어진 JSON 스키마에 맞는 유효한 JSON 객체만 출력하라. 모든 대사와 퀘스트는 자연스러운 한국어로 작성하라.\n"
            "몬스터 ID 규칙:\n"
            "- 초원 사냥터(Lv.1~11): slime, orange_mushroom, stump\n"
            "- 심연 사냥터(Lv.12~22): abyss_knight, shadow_golem, neon_reaper\n"
            "- 보스 던전(Lv.18+ 또는 전투력 12,000+): crimson_balrog (target_count=1, quest_type='boss')\n"
            "보상 큐브는 6~20개 사이로 후하게 지급하라."
        )

        user_prompt = (
            f"[플레이어 실시간 스펙 컨텍스트]\n"
            f"- 닉네임: {ctx.player_name}\n"
            f"- 직업: {ctx.job_name} ({ctx.job_branch} 계열, 주스탯 {ctx.main_stat})\n"
            f"- 레벨: Lv.{ctx.level} / 종합 전투력: {ctx.combat_power:,}\n"
            f"- 보유 골드: {ctx.gold:,} G / 보유 혜자 큐브: {ctx.cubes}개 / 누적 처치: {ctx.total_kills}마리\n"
            f"- 장착 장비 및 잠재능력:\n{gear_text}\n"
            f"- 진행 중인 퀘스트: {', '.join(ctx.active_quest_titles) if ctx.active_quest_titles else '없음'}\n\n"
            f"[플레이어 발화]\n\"{req.user_message}\"\n\n"
            f"[지시]\n"
            f"1) 대사에서 플레이어의 직업('{ctx.job_name}'), 레벨(Lv.{ctx.level}), 장착 장비 중 최소 1개의 등급/잠재능력을 구체적으로 언급하라.\n"
            f"2) {quest_instruction}"
        )
        return system_prompt, user_prompt

    def _parse_llm_json(self, raw_text: str) -> Optional[StructuredNpcReply]:
        text = raw_text.strip()
        if text.startswith("```"):
            lines = text.splitlines()
            text = "\n".join(line for line in lines if not line.strip().startswith("```")).strip()
        data = json.loads(text)
        if not isinstance(data, dict) or not data.get("dialogue"):
            return None
        emotion = data.get("emotion", "encouraging")
        if emotion not in ("excited", "impressed", "encouraging", "curious", "fierce"):
            emotion = "encouraging"
        oq_raw = data.get("offered_quest")
        oq: Optional[StructuredQuestSchema] = None
        if isinstance(oq_raw, dict) and oq_raw.get("title"):
            m_id = oq_raw.get("target_monster_id", "orange_mushroom")
            if m_id not in MONSTER_NAMES:
                m_id = "orange_mushroom"
            q_type = oq_raw.get("quest_type", "hunt")
            if q_type not in ("hunt", "collect", "boss"):
                q_type = "boss" if m_id == "crimson_balrog" else "hunt"
            oq = StructuredQuestSchema(
                title=str(oq_raw.get("title", "맞춤형 동적 퀘스트")),
                description=str(oq_raw.get("description", "몬스터를 처치하고 혜자 큐브 보상을 받아가세요.")),
                quest_type=q_type,
                target_monster_id=m_id,  # type: ignore[arg-type]
                target_count=max(1, min(12, int(oq_raw.get("target_count", 5)))),
                reward_gold=max(1000, min(30000, int(oq_raw.get("reward_gold", 3000)))),
                reward_cubes=max(5, min(25, int(oq_raw.get("reward_cubes", 10)))),
                reward_exp=max(150, min(12000, int(oq_raw.get("reward_exp", 500)))),
                flavor_quote=str(oq_raw.get("flavor_quote", "건투를 빈다!")),
            )
        return StructuredNpcReply(dialogue=str(data["dialogue"]), emotion=emotion, offered_quest=oq)

    def _call_gemini(self, system_prompt: str, user_prompt: str) -> Optional[Tuple[StructuredNpcReply, str]]:
        api_key = self._get_gemini_api_key()
        if not api_key:
            return None
        try:
            from google import genai

            client = genai.Client(api_key=api_key)
            schema = StructuredNpcReply.model_json_schema()
            interaction = client.interactions.create(
                model=self.gemini_model,
                system_instruction=system_prompt,
                input=user_prompt,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": schema,
                },
            )
            raw_text = interaction.output_text
            if not raw_text:
                return None
            parsed = self._parse_llm_json(raw_text)
            if not parsed:
                return None
            return parsed, f"gemini:{self.gemini_model}"
        except Exception:
            return None

    def _call_ollama(self, system_prompt: str, user_prompt: str) -> Optional[Tuple[StructuredNpcReply, str]]:
        ok, model = self.probe_ollama()
        if not ok or not model:
            return None
        try:
            schema = StructuredNpcReply.model_json_schema()
            payload = {
                "model": model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "format": schema,
                "stream": False,
                "options": {
                    "temperature": 0.7,
                    "num_predict": 420,
                },
            }
            with httpx.Client(timeout=35.0) as client:
                r = client.post(f"{self.ollama_base_url}/api/chat", json=payload)
                if r.status_code != 200:
                    return None
                content = r.json().get("message", {}).get("content", "")
                if not content:
                    return None
                parsed = self._parse_llm_json(content)
                if not parsed:
                    return None
                return parsed, f"ollama:{model}"
        except Exception:
            return None

    def _generate_contextual_fallback(self, req: NpcChatRequest) -> Tuple[StructuredNpcReply, str]:
        ctx = req.player_context
        job_flavor = JOB_FLAVOR_NOTES.get(ctx.job_id, "화려한 고유 스킬")
        wpn = ctx.equipped.get("weapon")
        if wpn:
            wpn_grade_kr = GRADE_KR.get(wpn.grade, wpn.grade)
            first_pot = wpn.potentials[0].label if wpn.potentials else "기본 잠재능력"
            prime_cnt = sum(1 for p in wpn.potentials if p.isPrime)
            gear_comment = (
                f"[{wpn_grade_kr}] {wpn.name}에 붙은 '{first_pot}' 옵션이 아주 눈부시군!"
                if wpn.grade in ("unique", "legendary") or prime_cnt >= 2
                else f"[{wpn_grade_kr}] {wpn.name}의 '{first_pot}' 옵션도 나쁘진 않지만, 혜자 블랙 큐브로 유니크·레전드리 3줄을 노려보면 전투력이 폭발할 걸세!"
            )
        else:
            gear_comment = "아직 무기를 장착하지 않았군! 인벤토리([I])에서 무기를 먼저 착용해 보게!"

        want_quest = req.request_quest or any(
            kw in req.user_message for kw in ("퀘스트", "의뢰", "토벌", "사냥", "큐브", "보상", "임무")
        )

        offered: Optional[StructuredQuestSchema] = None
        if want_quest:
            if ctx.level >= 18 or ctx.combat_power >= 12000:
                target_id = "crimson_balrog"
                q_type = "boss"
                count = 1
                title = f"[{ctx.job_name}] 파멸의 군주 크림슨 발록 결전"
                desc = f"Lv.{ctx.level} {ctx.job_name}의 {job_flavor}(으)로 보스 던전의 크림슨 발록을 토벌하고 전설의 큐브 보급품을 획득하세요."
                reward_gold = 8500 + ctx.level * 350
                reward_cubes = 18
                reward_exp = 4200 + ctx.level * 220
            elif ctx.level >= 10 or ctx.combat_power >= 4500:
                target_id = random.choice(["abyss_knight", "shadow_golem", "neon_reaper"])
                q_type = "collect" if req.npc_id == "blacksmith_vulcan" else "hunt"
                count = random.randint(4, 6)
                m_name = MONSTER_NAMES[target_id]
                title = (
                    f"[{ctx.job_name}] 심연의 {m_name} 마력석 채집"
                    if q_type == "collect"
                    else f"[{ctx.job_name}] 심연 사냥터 {m_name} 소탕"
                )
                desc = f"심연 사냥터에서 {m_name} {count}마리를 제압해 {ctx.job_name} 전용 강화 자원과 혜자 큐브를 확보하세요."
                reward_gold = 4200 + ctx.level * 260
                reward_cubes = 12
                reward_exp = 1600 + ctx.level * 140
            else:
                target_id = random.choice(["slime", "orange_mushroom", "stump"])
                q_type = "collect" if req.npc_id == "blacksmith_vulcan" else "hunt"
                count = random.randint(4, 6)
                m_name = MONSTER_NAMES[target_id]
                title = (
                    f"[{ctx.job_name}] {m_name} 큐브 파편 수집"
                    if q_type == "collect"
                    else f"[{ctx.job_name}] 초원 사냥터 {m_name} 토벌"
                )
                desc = f"초원 사냥터에서 {m_name} {count}마리를 처치하고 넉넉한 혜자 블랙 큐브와 골드를 받아가세요!"
                reward_gold = 2200 + ctx.level * 180
                reward_cubes = 10
                reward_exp = 420 + ctx.level * 85

            offered = StructuredQuestSchema(
                title=title,
                description=desc,
                quest_type=q_type,
                target_monster_id=target_id,  # type: ignore[arg-type]
                target_count=count,
                reward_gold=reward_gold,
                reward_cubes=reward_cubes,
                reward_exp=reward_exp,
                flavor_quote=(
                    "돌아오면 내가 직접 벼려낸 혜자 블랙 큐브를 한 아름 안겨주지!"
                    if req.npc_id == "blacksmith_vulcan"
                    else "길드의 명예를 걸고 최고의 큐브와 골드 보상을 약속드릴게요!"
                ),
            )

        if req.npc_id == "blacksmith_vulcan":
            dialogue = (
                f"호오! {job_flavor}을(를) 다루는 Lv.{ctx.level} {ctx.job_name} '{ctx.player_name}' 자네로군! "
                f"자네가 쥔 {gear_comment} "
                f"현재 보유한 큐브가 {ctx.cubes}개이니, [U] 키로 5회 100% 천장 블랙 큐브를 아낌없이 돌려보게나!"
            )
            emotion = "excited" if wpn and wpn.grade in ("unique", "legendary") else "encouraging"
        else:
            zone_hint = (
                "보스 던전의 크림슨 발록에 도전해 보스 전용 장비와 큐브 5연속 드랍을 노려보실 타이밍입니다!"
                if ctx.level >= 18 or ctx.combat_power >= 12000
                else "별빛 심연 사냥터에서 어비스 나이트와 네온 리퍼를 사냥하며 아케인 장비를 맞춰보세요."
                if ctx.level >= 10
                else "먼저 버섯 언덕 초원 사냥터에서 [Z][X][C][V] 콤보로 빠르게 레벨업과 큐브 파밍을 추천드려요."
            )
            dialogue = (
                f"어서 오세요, {ctx.job_name} {ctx.player_name}님! Lv.{ctx.level}에 전투력 {ctx.combat_power:,}이라니 성장세가 대단하시네요. "
                f"{gear_comment} 지금 스펙이라면 {zone_hint}"
            )
            emotion = "impressed"

        return StructuredNpcReply(dialogue=dialogue, emotion=emotion, offered_quest=offered), "smart-context-fallback"

    def chat(self, req: NpcChatRequest) -> NpcChatResponse:
        system_prompt, user_prompt = self._build_prompt(req)

        result: Optional[Tuple[StructuredNpcReply, str]] = None
        if self.provider_mode == "gemini":
            result = self._call_gemini(system_prompt, user_prompt)
        elif self.provider_mode == "ollama":
            result = self._call_ollama(system_prompt, user_prompt)
        elif self.provider_mode == "fallback":
            result = None
        else:
            result = self._call_gemini(system_prompt, user_prompt)
            if result is None:
                result = self._call_ollama(system_prompt, user_prompt)

        if result is None:
            result = self._generate_contextual_fallback(req)

        parsed, provider = result
        npc_name = NPC_META[req.npc_id]["name"]

        offered_out: Optional[OfferedQuestOut] = None
        if parsed.offered_quest is not None:
            oq = parsed.offered_quest
            m_id = oq.target_monster_id if oq.target_monster_id in MONSTER_NAMES else "orange_mushroom"
            offered_out = OfferedQuestOut(
                id=f"quest_{uuid.uuid4().hex[:10]}",
                title=oq.title,
                description=oq.description,
                quest_type=oq.quest_type,
                target_monster_id=m_id,
                target_name=MONSTER_NAMES[m_id],
                target_count=1 if m_id == "crimson_balrog" else max(1, min(12, oq.target_count)),
                reward_gold=oq.reward_gold,
                reward_cubes=oq.reward_cubes,
                reward_exp=oq.reward_exp,
                flavor_quote=oq.flavor_quote,
            )

        return NpcChatResponse(
            npc_id=req.npc_id,
            npc_name=npc_name,
            dialogue=parsed.dialogue,
            emotion=parsed.emotion,
            provider=provider,
            offered_quest=offered_out,
        )


llm_service = LlmNpcService()
