import { DynamicQuest, EquipItem, EquipSlot, MapId, SavePayload } from '../types/game';

const API_BASE = '/api';

export interface LlmStatusResponse {
  status: string;
  active_provider: string;
  provider_mode?: 'auto' | 'gemini' | 'ollama' | 'fallback';
  ollama_available: boolean;
  ollama_model: string | null;
  gemini_configured: boolean;
}

export interface AiSettingsResponse {
  provider_mode: 'auto' | 'gemini' | 'ollama' | 'fallback';
  has_gemini_key: boolean;
  gemini_key_masked: string | null;
  gemini_model: string;
  ollama_base_url: string;
  ollama_model: string;
  available_ollama_models: string[];
  data_dir: string;
  health: LlmStatusResponse;
}

export interface AiSettingsUpdatePayload {
  provider_mode: 'auto' | 'gemini' | 'ollama' | 'fallback';
  gemini_api_key?: string | null;
  gemini_model: string;
  ollama_base_url: string;
  ollama_model: string;
}

export interface NpcChatRequestPayload {
  npc_id: 'blacksmith_vulcan' | 'guildmaster_aria';
  user_message: string;
  request_quest?: boolean;
  player_context: {
    player_id: string;
    player_name: string;
    job_id: string;
    job_name: string;
    job_branch: string;
    main_stat: string;
    level: number;
    combat_power: number;
    current_map: MapId;
    gold: number;
    cubes: number;
    total_kills: number;
    equipped: Record<EquipSlot, EquipItem | null>;
    active_quest_titles: string[];
  };
}

export interface NpcChatResponsePayload {
  npc_id: 'blacksmith_vulcan' | 'guildmaster_aria';
  npc_name: string;
  dialogue: string;
  emotion: string;
  provider: string;
  offered_quest: {
    id: string;
    title: string;
    description: string;
    quest_type: 'hunt' | 'collect' | 'boss';
    target_monster_id: string;
    target_name: string;
    target_count: number;
    reward_gold: number;
    reward_cubes: number;
    reward_exp: number;
    flavor_quote: string;
  } | null;
}

export async function fetchHealth(): Promise<LlmStatusResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return null;
    return (await res.json()) as LlmStatusResponse;
  } catch {
    return null;
  }
}

export async function fetchAiSettings(): Promise<AiSettingsResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/settings`);
    if (!res.ok) return null;
    return (await res.json()) as AiSettingsResponse;
  } catch {
    return null;
  }
}

export async function updateAiSettings(payload: AiSettingsUpdatePayload): Promise<AiSettingsResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as AiSettingsResponse;
  } catch {
    return null;
  }
}

export async function saveCharacterToBackend(payload: SavePayload): Promise<{ ok: boolean; saved_at?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, saved_at: data.saved_at };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export async function loadCharacterFromBackend(playerId = 'hero_default'): Promise<SavePayload | null> {
  try {
    const res = await fetch(`${API_BASE}/save/${encodeURIComponent(playerId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.save_data as SavePayload;
  } catch {
    return null;
  }
}

export async function sendNpcChat(payload: NpcChatRequestPayload): Promise<NpcChatResponsePayload> {
  const res = await fetch(`${API_BASE}/npc/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`NPC API error: ${res.status}`);
  }
  return (await res.json()) as NpcChatResponsePayload;
}

export async function syncQuestStatus(
  playerId: string,
  quest: DynamicQuest,
  action: 'accept' | 'complete'
): Promise<{ ok: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/quests/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player_id: playerId, quest }),
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}
