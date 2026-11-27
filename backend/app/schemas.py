from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


PotentialGrade = Literal["rare", "epic", "unique", "legendary"]
EquipSlot = Literal["weapon", "top", "bottom", "accessory"]
NpcId = Literal["blacksmith_vulcan", "guildmaster_aria"]
QuestType = Literal["hunt", "collect", "boss"]
ValidMonsterId = Literal[
    "slime",
    "orange_mushroom",
    "stump",
    "abyss_knight",
    "shadow_golem",
    "neon_reaper",
    "crimson_balrog",
]


class PotentialLine(BaseModel):
    stat: str
    value: int
    label: str
    isPrime: bool = False


class EquipItem(BaseModel):
    uid: str
    templateId: str
    name: str
    slot: EquipSlot
    levelReq: int = 1
    baseAtk: int = 0
    baseMainStat: int = 0
    baseHp: int = 0
    grade: PotentialGrade = "rare"
    potentials: List[PotentialLine] = Field(default_factory=list)
    pityCount: int = 0
    iconColor: str = "#38bdf8"


class StatsAllocation(BaseModel):
    STR: int = 10
    DEX: int = 10
    INT: int = 10
    LUK: int = 10


class DynamicQuest(BaseModel):
    id: str
    npcId: NpcId
    npcName: str
    title: str
    description: str
    questType: QuestType
    targetMonsterId: str
    targetName: str
    targetCount: int
    currentCount: int = 0
    rewardGold: int
    rewardCubes: int
    rewardExp: int
    status: Literal["offered", "active", "completed", "claimed"] = "active"
    flavorQuote: Optional[str] = None


class SavePayload(BaseModel):
    player_id: str = "hero_default"
    player_name: str
    job_id: str
    level: int = 1
    exp: int = 0
    exp_to_next: int = 100
    hp: int = 500
    mp: int = 200
    stat_points: int = 0
    stats: StatsAllocation
    gold: int = 0
    cubes: int = 0
    hp_potions: int = 0
    mp_potions: int = 0
    current_map: str = "town"
    equipped: Dict[str, Optional[EquipItem]] = Field(default_factory=dict)
    inventory: List[EquipItem] = Field(default_factory=list)
    quests: List[DynamicQuest] = Field(default_factory=list)
    total_kills: int = 0
    cubes_used: int = 0


class PlayerContext(BaseModel):
    player_id: str = "hero_default"
    player_name: str = "별빛용사"
    job_id: str
    job_name: str
    job_branch: str
    main_stat: str
    level: int = 1
    combat_power: int = 1000
    current_map: str = "town"
    gold: int = 0
    cubes: int = 0
    total_kills: int = 0
    equipped: Dict[str, Optional[EquipItem]] = Field(default_factory=dict)
    active_quest_titles: List[str] = Field(default_factory=list)


class NpcChatRequest(BaseModel):
    npc_id: NpcId
    user_message: str
    request_quest: bool = False
    player_context: PlayerContext


# ====== Strict Structured Output Schema for Gemini / Ollama ======
class StructuredQuestSchema(BaseModel):
    title: str = Field(description="짧고 몰입감 있는 한국어 퀘스트 제목")
    description: str = Field(description="플레이어의 직업과 장비 상황을 반영한 퀘스트 설명 (1~2문장)")
    quest_type: QuestType = Field(description="hunt, collect, boss 중 하나")
    target_monster_id: ValidMonsterId = Field(
        description="반드시 slime, orange_mushroom, stump, abyss_knight, shadow_golem, neon_reaper, crimson_balrog 중 하나"
    )
    target_count: int = Field(ge=1, le=12, description="목표 처치/수집 수량 (보스는 1, 일반 몬스터는 3~8)")
    reward_gold: int = Field(ge=1000, le=30000, description="보상 골드")
    reward_cubes: int = Field(ge=5, le=25, description="보상 혜자 블랙 큐브 개수")
    reward_exp: int = Field(ge=150, le=12000, description="보상 경험치")
    flavor_quote: str = Field(description="NPC의 격려 한마디")


class StructuredNpcReply(BaseModel):
    dialogue: str = Field(
        description="NPC 말투로 플레이어의 현재 직업, 레벨, 장착 장비 등급과 잠재능력 옵션을 구체적으로 언급하는 한국어 대사 (2~4문장)"
    )
    emotion: Literal["excited", "impressed", "encouraging", "curious", "fierce"] = Field(
        default="encouraging", description="NPC 감정 상태"
    )
    offered_quest: Optional[StructuredQuestSchema] = Field(
        default=None,
        description="플레이어가 퀘스트를 요청했거나 적절한 타이밍일 때 발급하는 맞춤 동적 퀘스트 (불필요하면 null)",
    )


class OfferedQuestOut(BaseModel):
    id: str
    title: str
    description: str
    quest_type: QuestType
    target_monster_id: str
    target_name: str
    target_count: int
    reward_gold: int
    reward_cubes: int
    reward_exp: int
    flavor_quote: str


class NpcChatResponse(BaseModel):
    npc_id: NpcId
    npc_name: str
    dialogue: str
    emotion: str
    provider: str
    offered_quest: Optional[OfferedQuestOut] = None


class QuestActionRequest(BaseModel):
    player_id: str = "hero_default"
    quest: Dict[str, Any]


class AiSettingsUpdateRequest(BaseModel):
    provider_mode: Literal["auto", "gemini", "ollama", "fallback"] = "auto"
    gemini_api_key: Optional[str] = None  # None = keep existing, "" = clear
    gemini_model: str = "gemini-4-hydrogen"
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = ""

