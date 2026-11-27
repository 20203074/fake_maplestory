import { create } from 'zustand';
import {
  ComputedStats,
  CubeRollPreview,
  DynamicQuest,
  EquipItem,
  EquipSlot,
  MainStatType,
  MapId,
  NpcChatMessage,
  SavePayload,
  SkillSlot,
  StatsAllocation,
} from '../types/game';
import { BALANCED_SKILL_SPECS, getJobById } from '../data/jobs';
import { createStarterEquipment, rollGenerousCube } from '../data/items';
import { soundFX } from '../engine/SoundFX';
import {
  fetchHealth,
  LlmStatusResponse,
  loadCharacterFromBackend,
  saveCharacterToBackend,
  sendNpcChat,
  syncQuestStatus,
} from '../services/api';

export interface ToastNotice {
  id: string;
  text: string;
  tone: 'info' | 'gold' | 'epic' | 'danger';
}

export type ActiveModal = null | 'inventory' | 'stats' | 'cube' | 'npc' | 'job_select' | 'ai_settings';

export interface GameState {
  // Core Identity
  playerId: string;
  playerName: string;
  hasChosenJob: boolean;
  jobId: string;

  // Progression
  level: number;
  exp: number;
  expToNext: number;
  hp: number;
  mp: number;
  statPoints: number;
  stats: StatsAllocation;

  // Resources
  gold: number;
  cubes: number;
  hpPotions: number;
  mpPotions: number;
  totalKills: number;
  cubesUsed: number;

  // Map & Live Combat HUD state
  currentMap: MapId;
  pendingSpawnPos: { x: number; y: number } | null;
  skillCooldowns: Record<SkillSlot, number>;
  buffRemaining: number;
  bossStatus: { name: string; hp: number; maxHp: number } | null;
  nearbyInteractable: { kind: 'portal' | 'npc'; label: string; id: string } | null;

  // Gear & Cube
  equipped: Record<EquipSlot, EquipItem | null>;
  inventory: EquipItem[];
  selectedCubeItemUid: string | null;
  cubePreview: CubeRollPreview | null;

  // Quests & AI NPC
  quests: DynamicQuest[];
  activeNpcId: 'blacksmith_vulcan' | 'guildmaster_aria' | null;
  npcHistories: Record<'blacksmith_vulcan' | 'guildmaster_aria', NpcChatMessage[]>;
  npcLoading: boolean;
  offeredQuest: DynamicQuest | null;

  // UI & System
  activeModal: ActiveModal;
  toasts: ToastNotice[];
  muted: boolean;
  autoLoot: boolean;
  llmStatus: LlmStatusResponse | null;
  saveStatus: string | null;

  // Derived calculator
  getComputedStats: () => ComputedStats;

  // Actions
  selectJob: (jobId: string, playerName?: string, resetStarterGear?: boolean) => void;
  setActiveModal: (modal: ActiveModal) => void;
  toggleModal: (modal: Exclude<ActiveModal, null>) => void;
  pushToast: (text: string, tone?: ToastNotice['tone']) => void;
  dismissToast: (id: string) => void;
  toggleMute: () => void;
  toggleAutoLoot: () => void;

  // Combat & Progression Actions
  allocateStat: (stat: MainStatType, amount?: number) => void;
  autoAllocateStats: () => void;
  gainRewards: (opts: { exp?: number; gold?: number; cubes?: number; hpPotions?: number; mpPotions?: number; equip?: EquipItem }) => boolean;
  takeDamage: (dmg: number) => void;
  usePotion: (type: 'hp' | 'mp') => boolean;
  spendMp: (amount: number) => boolean;
  triggerSkillCooldown: (slot: SkillSlot) => void;
  tickTimers: (dt: number) => void;
  setBossStatus: (status: { name: string; hp: number; maxHp: number } | null) => void;
  setNearbyInteractable: (info: { kind: 'portal' | 'npc'; label: string; id: string } | null) => void;
  changeMap: (targetMap: MapId, spawnX?: number, spawnY?: number) => void;
  clearPendingSpawn: () => void;
  recordMonsterKill: (monsterId: string, isBoss: boolean) => void;

  // Inventory & Cube Actions
  equipItem: (uid: string) => void;
  unequipSlot: (slot: EquipSlot) => void;
  sellItem: (uid: string) => void;
  openCubeForItem: (uid: string) => void;
  rollCube: () => void;
  resolveCubeChoice: (choice: 'before' | 'after') => void;
  buyCubesWithGold: (count: number) => void;

  // AI NPC & Quest Actions
  openNpcDialog: (npcId: 'blacksmith_vulcan' | 'guildmaster_aria') => void;
  chatWithNpc: (message: string, requestQuest?: boolean) => Promise<void>;
  acceptOfferedQuest: () => Promise<void>;
  claimQuestReward: (questId: string) => Promise<void>;

  // Backend Persistence
  refreshBackendHealth: () => Promise<void>;
  saveToServer: () => Promise<void>;
  loadFromServer: () => Promise<boolean>;
}

function calcExpToNext(level: number): number {
  return Math.floor(100 * Math.pow(1.28, level - 1));
}

export function computePlayerStats(state: Pick<GameState, 'jobId' | 'level' | 'stats' | 'equipped' | 'buffRemaining'>): ComputedStats {
  const job = getJobById(state.jobId);
  let equipAtk = 0;
  let equipMainStat = 0;
  let equipHp = 0;

  let atkPct = 0;
  let strPct = 0;
  let dexPct = 0;
  let intPct = 0;
  let lukPct = 0;
  let allStatPct = 0;
  let bossDmgPct = 0;
  let critRate = 20; // Generous baseline crit rate
  let critDmg = 50; // Base +50% crit damage -> 1.5x
  let ignoreDef = 0;

  (Object.values(state.equipped) as (EquipItem | null)[]).forEach((item) => {
    if (!item) return;
    equipAtk += item.baseAtk;
    equipMainStat += item.baseMainStat;
    equipHp += item.baseHp;
    for (const pot of item.potentials) {
      switch (pot.stat) {
        case 'atkPct':
          atkPct += pot.value;
          break;
        case 'strPct':
          strPct += pot.value;
          break;
        case 'dexPct':
          dexPct += pot.value;
          break;
        case 'intPct':
          intPct += pot.value;
          break;
        case 'lukPct':
          lukPct += pot.value;
          break;
        case 'allStatPct':
          allStatPct += pot.value;
          break;
        case 'bossDmgPct':
          bossDmgPct += pot.value;
          break;
        case 'critRate':
          critRate += pot.value;
          break;
        case 'critDmg':
          critDmg += pot.value;
          break;
        case 'ignoreDef':
          ignoreDef += pot.value;
          break;
      }
    }
  });

  if (state.buffRemaining > 0) {
    atkPct += BALANCED_SKILL_SPECS.V.buffAtkPct ?? 35;
    critRate += BALANCED_SKILL_SPECS.V.buffCritRate ?? 25;
    critDmg += BALANCED_SKILL_SPECS.V.buffCritDmg ?? 35;
  }

  const rawSTR = state.stats.STR + (job.mainStat === 'STR' ? equipMainStat : Math.floor(equipMainStat * 0.2));
  const rawDEX = state.stats.DEX + (job.mainStat === 'DEX' ? equipMainStat : Math.floor(equipMainStat * 0.2));
  const rawINT = state.stats.INT + (job.mainStat === 'INT' ? equipMainStat : Math.floor(equipMainStat * 0.2));
  const rawLUK = state.stats.LUK + (job.mainStat === 'LUK' ? equipMainStat : Math.floor(equipMainStat * 0.2));

  const totalSTR = Math.round(rawSTR * (1 + (strPct + allStatPct) / 100));
  const totalDEX = Math.round(rawDEX * (1 + (dexPct + allStatPct) / 100));
  const totalINT = Math.round(rawINT * (1 + (intPct + allStatPct) / 100));
  const totalLUK = Math.round(rawLUK * (1 + (lukPct + allStatPct) / 100));

  const mainStatValue =
    job.mainStat === 'STR'
      ? totalSTR
      : job.mainStat === 'DEX'
      ? totalDEX
      : job.mainStat === 'INT'
      ? totalINT
      : totalLUK;

  const baseAtk = 28 + state.level * 6 + equipAtk + Math.floor(mainStatValue * 1.45);
  const totalAtk = Math.round(baseAtk * (1 + atkPct / 100));
  const clampedCritRate = Math.min(100, critRate);
  const maxHp = 420 + state.level * 65 + equipHp + totalSTR * 2;
  const maxMp = 200 + state.level * 22 + totalINT * 2;

  const critExpectedMult = 1 + (clampedCritRate / 100) * (critDmg / 100);
  const combatPower = Math.round(
    totalAtk * critExpectedMult * (1 + bossDmgPct / 220) * (1 + Math.min(90, ignoreDef) / 300) * 12
  );

  return {
    totalSTR,
    totalDEX,
    totalINT,
    totalLUK,
    mainStatValue,
    baseAtk,
    atkPct,
    totalAtk,
    critRate: clampedCritRate,
    critDmg,
    bossDmgPct,
    ignoreDef: Math.min(95, ignoreDef),
    maxHp,
    maxMp,
    combatPower,
  };
}

const initialJob = getJobById('blade_knight');
const initialGear = createStarterEquipment(initialJob.mainStat);

export const useGameStore = create<GameState>((set, get) => ({
  playerId: 'hero_default',
  playerName: '별빛용사',
  hasChosenJob: false,
  jobId: 'blade_knight',

  level: 1,
  exp: 0,
  expToNext: calcExpToNext(1),
  hp: 820,
  mp: 260,
  statPoints: 10,
  stats: { STR: 20, DEX: 12, INT: 12, LUK: 12 },

  gold: 3500,
  cubes: 15, // Start with 15 Generous Black Cubes for immediate dopamine!
  hpPotions: 15,
  mpPotions: 15,
  totalKills: 0,
  cubesUsed: 0,

  currentMap: 'town',
  pendingSpawnPos: null,
  skillCooldowns: { Z: 0, X: 0, C: 0, V: 0 },
  buffRemaining: 0,
  bossStatus: null,
  nearbyInteractable: null,

  equipped: initialGear,
  inventory: [],
  selectedCubeItemUid: initialGear.weapon.uid,
  cubePreview: null,

  quests: [],
  activeNpcId: null,
  npcHistories: {
    blacksmith_vulcan: [],
    guildmaster_aria: [],
  },
  npcLoading: false,
  offeredQuest: null,

  activeModal: null,
  toasts: [],
  muted: false,
  autoLoot: true,
  llmStatus: null,
  saveStatus: null,

  getComputedStats: () => computePlayerStats(get()),

  selectJob: (jobId, playerName, resetStarterGear = false) => {
    const job = getJobById(jobId);
    const prev = get();
    const totalAllocated = prev.stats.STR + prev.stats.DEX + prev.stats.INT + prev.stats.LUK;
    const baseOther = 10;
    const mainVal = Math.max(20, totalAllocated - baseOther * 3);
    const newStats: StatsAllocation = {
      STR: job.mainStat === 'STR' ? mainVal : baseOther,
      DEX: job.mainStat === 'DEX' ? mainVal : baseOther,
      INT: job.mainStat === 'INT' ? mainVal : baseOther,
      LUK: job.mainStat === 'LUK' ? mainVal : baseOther,
    };

    const nextEquipped = resetStarterGear ? createStarterEquipment(job.mainStat) : prev.equipped;
    const computed = computePlayerStats({
      jobId,
      level: prev.level,
      stats: newStats,
      equipped: nextEquipped,
      buffRemaining: 0,
    });

    set({
      jobId,
      playerName: playerName?.trim() || prev.playerName,
      hasChosenJob: true,
      activeModal: null,
      stats: newStats,
      equipped: nextEquipped,
      selectedCubeItemUid: nextEquipped.weapon?.uid ?? prev.selectedCubeItemUid,
      hp: computed.maxHp,
      mp: computed.maxMp,
      skillCooldowns: { Z: 0, X: 0, C: 0, V: 0 },
      buffRemaining: 0,
    });
    get().pushToast(`[${job.name}] 직업으로 전직 완료! 주스탯(${job.mainStat})이 자동 최적화되었습니다.`, 'epic');
  },

  setActiveModal: (modal) => set({ activeModal: modal }),

  toggleModal: (modal) =>
    set((s) => ({
      activeModal: s.activeModal === modal ? null : modal,
    })),

  pushToast: (text, tone = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-4), { id, text, tone }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),

  toggleMute: () =>
    set((s) => {
      soundFX.muted = !s.muted;
      return { muted: !s.muted };
    }),

  toggleAutoLoot: () =>
    set((s) => ({ autoLoot: !s.autoLoot })),

  allocateStat: (stat, amount = 1) => {
    const s = get();
    if (s.statPoints <= 0) return;
    const spend = Math.min(amount, s.statPoints);
    const nextStats = { ...s.stats, [stat]: s.stats[stat] + spend };
    set({
      stats: nextStats,
      statPoints: s.statPoints - spend,
    });
  },

  autoAllocateStats: () => {
    const s = get();
    if (s.statPoints <= 0) return;
    const job = getJobById(s.jobId);
    const nextStats = { ...s.stats, [job.mainStat]: s.stats[job.mainStat] + s.statPoints };
    set({
      stats: nextStats,
      statPoints: 0,
    });
    s.pushToast(`남은 AP가 주스탯 [${job.mainStat}]에 모두 자동 분배되었습니다!`, 'gold');
  },

  gainRewards: ({ exp = 0, gold = 0, cubes = 0, hpPotions = 0, mpPotions = 0, equip }) => {
    const s = get();
    let level = s.level;
    let curExp = s.exp + exp;
    let expToNext = s.expToNext;
    let statPoints = s.statPoints;
    let leveledUp = false;

    while (curExp >= expToNext) {
      curExp -= expToNext;
      level += 1;
      statPoints += 5;
      expToNext = calcExpToNext(level);
      leveledUp = true;
    }

    const nextInv = equip ? [...s.inventory, equip] : s.inventory;
    const nextComputed = computePlayerStats({
      jobId: s.jobId,
      level,
      stats: s.stats,
      equipped: s.equipped,
      buffRemaining: s.buffRemaining,
    });

    set({
      level,
      exp: curExp,
      expToNext,
      statPoints,
      gold: s.gold + gold,
      cubes: s.cubes + cubes,
      hpPotions: s.hpPotions + hpPotions,
      mpPotions: s.mpPotions + mpPotions,
      inventory: nextInv,
      hp: leveledUp ? nextComputed.maxHp : Math.min(nextComputed.maxHp, s.hp),
      mp: leveledUp ? nextComputed.maxMp : Math.min(nextComputed.maxMp, s.mp),
    });

    if (leveledUp) {
      soundFX.levelUp();
      get().pushToast(`LEVEL UP! Lv.${level} 달성! (AP +5 획득, HP/MP 완전 회복)`, 'gold');
    }
    return leveledUp;
  },

  takeDamage: (dmg) => {
    const s = get();
    const nextHp = Math.max(0, s.hp - Math.round(dmg));
    if (nextHp <= 0) {
      const computed = s.getComputedStats();
      set({
        hp: computed.maxHp,
        mp: computed.maxMp,
        currentMap: 'town',
        pendingSpawnPos: { x: 520, y: 600 },
        bossStatus: null,
      });
      s.pushToast('체력이 다해 헤네시스 포지 타운으로 안전 귀환했습니다!', 'danger');
    } else {
      set({ hp: nextHp });
    }
  },

  usePotion: (type) => {
    const s = get();
    const computed = s.getComputedStats();
    if (type === 'hp') {
      if (s.hpPotions <= 0 || s.hp >= computed.maxHp) return false;
      const heal = Math.round(computed.maxHp * 0.48);
      set({
        hpPotions: s.hpPotions - 1,
        hp: Math.min(computed.maxHp, s.hp + heal),
      });
      soundFX.loot();
      return true;
    } else {
      if (s.mpPotions <= 0 || s.mp >= computed.maxMp) return false;
      const heal = Math.round(computed.maxMp * 0.55);
      set({
        mpPotions: s.mpPotions - 1,
        mp: Math.min(computed.maxMp, s.mp + heal),
      });
      soundFX.loot();
      return true;
    }
  },

  spendMp: (amount) => {
    const s = get();
    if (s.mp < amount) {
      s.pushToast('MP가 부족합니다! [2] 키로 MP 포션을 사용하세요.', 'danger');
      return false;
    }
    set({ mp: Math.max(0, s.mp - amount) });
    return true;
  },

  triggerSkillCooldown: (slot) => {
    const spec = BALANCED_SKILL_SPECS[slot];
    set((s) => ({
      skillCooldowns: {
        ...s.skillCooldowns,
        [slot]: spec.cooldown,
      },
      buffRemaining: slot === 'V' ? spec.buffDuration ?? 15 : s.buffRemaining,
    }));
  },

  tickTimers: (dt) => {
    const s = get();
    const computed = s.getComputedStats();
    const nextCd: Record<SkillSlot, number> = {
      Z: Math.max(0, s.skillCooldowns.Z - dt),
      X: Math.max(0, s.skillCooldowns.X - dt),
      C: Math.max(0, s.skillCooldowns.C - dt),
      V: Math.max(0, s.skillCooldowns.V - dt),
    };
    const nextBuff = Math.max(0, s.buffRemaining - dt);
    // Gentle passive regen (stronger in town)
    const regenRate = s.currentMap === 'town' ? 0.14 : 0.025;
    const nextHp = Math.min(computed.maxHp, s.hp + computed.maxHp * regenRate * dt);
    const nextMp = Math.min(computed.maxMp, s.mp + computed.maxMp * (regenRate * 1.4) * dt);

    set({
      skillCooldowns: nextCd,
      buffRemaining: nextBuff,
      hp: nextHp,
      mp: nextMp,
    });
  },

  setBossStatus: (status) => set({ bossStatus: status }),
  setNearbyInteractable: (info) => set({ nearbyInteractable: info }),

  changeMap: (targetMap, spawnX, spawnY) => {
    set({
      currentMap: targetMap,
      pendingSpawnPos: spawnX !== undefined && spawnY !== undefined ? { x: spawnX, y: spawnY } : null,
      bossStatus: null,
      nearbyInteractable: null,
    });
  },

  clearPendingSpawn: () => set({ pendingSpawnPos: null }),

  recordMonsterKill: (monsterId, isBoss) => {
    const s = get();
    let anyCompleted = false;
    const updatedQuests = s.quests.map((q) => {
      if (q.status !== 'active') return q;
      const matches =
        q.targetMonsterId === monsterId ||
        q.targetMonsterId === 'any' ||
        (q.questType === 'boss' && isBoss);
      if (!matches) return q;
      const nextCount = Math.min(q.targetCount, q.currentCount + 1);
      const nextStatus: DynamicQuest['status'] = nextCount >= q.targetCount ? 'completed' : 'active';
      if (nextStatus === 'completed') {
        anyCompleted = true;
      }
      return { ...q, currentCount: nextCount, status: nextStatus };
    });

    set({
      totalKills: s.totalKills + 1,
      quests: updatedQuests,
    });

    if (anyCompleted) {
      soundFX.levelUp();
      get().pushToast('퀘스트 목표 달성! 우측 퀘스트 추적기에서 대량의 큐브 보상을 수령하세요!', 'gold');
    }
  },

  equipItem: (uid) => {
    const s = get();
    const item = s.inventory.find((i) => i.uid === uid);
    if (!item) return;
    const prevEquipped = s.equipped[item.slot];
    const nextInv = s.inventory.filter((i) => i.uid !== uid);
    if (prevEquipped) {
      nextInv.push(prevEquipped);
    }
    set({
      equipped: { ...s.equipped, [item.slot]: item },
      inventory: nextInv,
    });
    soundFX.loot();
    s.pushToast(`[${item.name}] 장착 완료!`, 'info');
  },

  unequipSlot: (slot) => {
    const s = get();
    const item = s.equipped[slot];
    if (!item) return;
    set({
      equipped: { ...s.equipped, [slot]: null },
      inventory: [...s.inventory, item],
    });
  },

  sellItem: (uid) => {
    const s = get();
    const item = s.inventory.find((i) => i.uid === uid);
    if (!item) return;
    const gradeMult = item.grade === 'legendary' ? 8 : item.grade === 'unique' ? 4 : item.grade === 'epic' ? 2 : 1;
    const value = (180 + item.levelReq * 45) * gradeMult;
    set({
      inventory: s.inventory.filter((i) => i.uid !== uid),
      gold: s.gold + value,
    });
    soundFX.loot();
    s.pushToast(`[${item.name}] 판매 (+${value.toLocaleString()} G)`, 'gold');
  },

  openCubeForItem: (uid) => {
    set({
      selectedCubeItemUid: uid,
      cubePreview: null,
      activeModal: 'cube',
    });
  },

  rollCube: () => {
    const s = get();
    if (s.cubePreview) {
      s.pushToast('먼저 [기존 옵션 유지] 또는 [새 옵션 적용]을 선택해 주세요!', 'info');
      return;
    }
    if (s.cubes <= 0) {
      s.pushToast('혜자 블랙 큐브가 부족합니다! 몬스터 사냥·퀘스트·골드 구매로 획득하세요.', 'danger');
      return;
    }

    const allItems = [
      ...(Object.values(s.equipped).filter(Boolean) as EquipItem[]),
      ...s.inventory,
    ];
    const target = allItems.find((i) => i.uid === s.selectedCubeItemUid) ?? allItems[0];
    if (!target) {
      s.pushToast('큐브를 사용할 장비가 없습니다.', 'danger');
      return;
    }

    const job = getJobById(s.jobId);
    const preview = rollGenerousCube(target, job.mainStat);

    // Update pity count immediately (grade/potentials apply upon choice, EXCEPT if tiered up, grade upgrades even if user keeps old potentials? In Maple Black Cube, choosing Before keeps Before grade+potentials or keeps tier-up? Standard generous MapleForge rule: choosing After applies new grade + new potentials; keeping Before keeps old potentials while still preserving tier-up if desired — let's keep Before = exact Before grade & potentials, After = After grade & potentials, clearly labeled, while pity count updates!)
    const updatePity = (item: EquipItem): EquipItem =>
      item.uid === target.uid ? { ...item, pityCount: preview.newPityCount } : item;

    const nextEquipped: Record<EquipSlot, EquipItem | null> = {
      weapon: s.equipped.weapon ? updatePity(s.equipped.weapon) : null,
      top: s.equipped.top ? updatePity(s.equipped.top) : null,
      bottom: s.equipped.bottom ? updatePity(s.equipped.bottom) : null,
      accessory: s.equipped.accessory ? updatePity(s.equipped.accessory) : null,
    };

    set({
      cubes: s.cubes - 1,
      cubesUsed: s.cubesUsed + 1,
      selectedCubeItemUid: target.uid,
      cubePreview: preview,
      equipped: nextEquipped,
      inventory: s.inventory.map(updatePity),
    });

    if (preview.isJackpot) {
      soundFX.cubeJackpot();
    } else {
      soundFX.cubeRoll();
    }
  },

  resolveCubeChoice: (choice) => {
    const s = get();
    const preview = s.cubePreview;
    if (!preview) return;

    if (choice === 'after') {
      const applyAfter = (item: EquipItem): EquipItem =>
        item.uid === preview.itemUid
          ? {
              ...item,
              grade: preview.afterGrade,
              potentials: preview.afterPotentials,
            }
          : item;

      set({
        equipped: {
          weapon: s.equipped.weapon ? applyAfter(s.equipped.weapon) : null,
          top: s.equipped.top ? applyAfter(s.equipped.top) : null,
          bottom: s.equipped.bottom ? applyAfter(s.equipped.bottom) : null,
          accessory: s.equipped.accessory ? applyAfter(s.equipped.accessory) : null,
        },
        inventory: s.inventory.map(applyAfter),
        cubePreview: null,
      });
      soundFX.loot();
      s.pushToast('새로운 잠재능력 옵션이 적용되었습니다!', 'epic');
    } else {
      // Even if keeping before potentials, if the roll tiered up, let's preserve the tier-up bonus generously or keep exact Before?
      // Black Cube authentic feel: Before keeps original grade & potentials!
      set({ cubePreview: null });
      s.pushToast('기존 잠재능력 옵션을 안전하게 유지했습니다.', 'info');
    }
  },

  buyCubesWithGold: (count) => {
    const cost = count * 500;
    const s = get();
    if (s.gold < cost) {
      s.pushToast(`골드가 부족합니다! (필요: ${cost.toLocaleString()} G)`, 'danger');
      return;
    }
    set({
      gold: s.gold - cost,
      cubes: s.cubes + count,
    });
    soundFX.loot();
    s.pushToast(`혜자 블랙 큐브 ${count}개 구매 완료! (-${cost.toLocaleString()} G)`, 'gold');
  },

  openNpcDialog: (npcId) => {
    set({
      activeNpcId: npcId,
      activeModal: 'npc',
      offeredQuest: null,
    });
    const history = get().npcHistories[npcId];
    if (history.length === 0) {
      get().chatWithNpc('안녕하세요! 제 현재 직업과 장비 상태를 보고 조언이나 퀘스트를 주세요.', true);
    }
  },

  chatWithNpc: async (message, requestQuest = false) => {
    const s = get();
    const npcId = s.activeNpcId;
    if (!npcId || s.npcLoading) return;

    const job = getJobById(s.jobId);
    const computed = s.getComputedStats();

    const userMsg: NpcChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: message,
      timestamp: Date.now(),
    };

    set((state) => ({
      npcLoading: true,
      npcHistories: {
        ...state.npcHistories,
        [npcId]: [...state.npcHistories[npcId], userMsg],
      },
    }));

    try {
      const resp = await sendNpcChat({
        npc_id: npcId,
        user_message: message,
        request_quest: requestQuest,
        player_context: {
          player_id: s.playerId,
          player_name: s.playerName,
          job_id: job.id,
          job_name: job.name,
          job_branch: job.branchLabel,
          main_stat: job.mainStat,
          level: s.level,
          combat_power: computed.combatPower,
          current_map: s.currentMap,
          gold: s.gold,
          cubes: s.cubes,
          total_kills: s.totalKills,
          equipped: s.equipped,
          active_quest_titles: s.quests.filter((q) => q.status === 'active').map((q) => q.title),
        },
      });

      const npcMsg: NpcChatMessage = {
        id: `n_${Date.now()}`,
        role: 'npc',
        text: resp.dialogue,
        timestamp: Date.now(),
        provider: resp.provider,
      };

      const nextOffer: DynamicQuest | null = resp.offered_quest
        ? {
            id: resp.offered_quest.id,
            npcId: resp.npc_id,
            npcName: resp.npc_name,
            title: resp.offered_quest.title,
            description: resp.offered_quest.description,
            questType: resp.offered_quest.quest_type,
            targetMonsterId: resp.offered_quest.target_monster_id,
            targetName: resp.offered_quest.target_name,
            targetCount: resp.offered_quest.target_count,
            currentCount: 0,
            rewardGold: resp.offered_quest.reward_gold,
            rewardCubes: resp.offered_quest.reward_cubes,
            rewardExp: resp.offered_quest.reward_exp,
            status: 'offered',
            flavorQuote: resp.offered_quest.flavor_quote,
          }
        : null;

      set((state) => ({
        npcLoading: false,
        offeredQuest: nextOffer ?? state.offeredQuest,
        npcHistories: {
          ...state.npcHistories,
          [npcId]: [...state.npcHistories[npcId], npcMsg],
        },
      }));
    } catch {
      // Resilient client-side fallback if backend server isn't started yet
      const wpn = s.equipped.weapon;
      const wpnText = wpn
        ? `${wpn.grade.toUpperCase()} 등급 [${wpn.name}](${wpn.potentials[0]?.label ?? '잠재능력'})`
        : '무기 미장착 상태';
      const fallbackNpcName = npcId === 'blacksmith_vulcan' ? '대장장이 볼칸' : '길드마스터 아리아';
      const fallbackText =
        npcId === 'blacksmith_vulcan'
          ? `호오! Lv.${s.level} ${job.name} 자네로군! 장착한 ${wpnText} 기운이 심상치 않아. (백엔드 서버 미연결 오프라인 모드 — 아래 긴급 의뢰를 수행하면 혜자 큐브를 두둑히 챙겨주지!)`
          : `반가워요, ${job.name} ${s.playerName}님! 전투력 ${computed.combatPower.toLocaleString()}의 기세가 훌륭하군요. 지금 스펙에 딱 맞는 맞춤 토벌 의뢰를 준비해 두었습니다!`;

      const fallbackQuest: DynamicQuest = {
        id: `q_local_${Date.now()}`,
        npcId,
        npcName: fallbackNpcName,
        title: s.level >= 12 ? `[${job.name}] 심연의 어비스 나이트 토벌` : `[${job.name}] 초원의 주황버섯 대청소`,
        description:
          s.level >= 12
            ? '심연 사냥터의 어비스 나이트를 처치해 장비 강화 에너지를 회수하세요.'
            : '초원 사냥터의 주황버섯을 처치하고 혜자 블랙 큐브 보급품을 받아가세요!',
        questType: 'hunt',
        targetMonsterId: s.level >= 12 ? 'abyss_knight' : 'orange_mushroom',
        targetName: s.level >= 12 ? '어비스 나이트' : '주황버섯',
        targetCount: 5,
        currentCount: 0,
        rewardGold: 2500 + s.level * 300,
        rewardCubes: 10,
        rewardExp: 350 + s.level * 80,
        status: 'offered',
        flavorQuote: '돌아오면 블랙 큐브를 한 아름 안겨주지!',
      };

      set((state) => ({
        npcLoading: false,
        offeredQuest: fallbackQuest,
        npcHistories: {
          ...state.npcHistories,
          [npcId]: [
            ...state.npcHistories[npcId],
            {
              id: `n_${Date.now()}`,
              role: 'npc',
              text: fallbackText,
              timestamp: Date.now(),
              provider: 'offline-fallback',
            },
          ],
        },
      }));
    }
  },

  acceptOfferedQuest: async () => {
    const s = get();
    const offer = s.offeredQuest;
    if (!offer) return;
    const activeQuest: DynamicQuest = { ...offer, status: 'active' };
    set({
      quests: [activeQuest, ...s.quests.filter((q) => q.id !== activeQuest.id)],
      offeredQuest: null,
    });
    soundFX.loot();
    s.pushToast(`퀘스트 수락: [${activeQuest.title}]`, 'epic');
    await syncQuestStatus(s.playerId, activeQuest, 'accept');
  },

  claimQuestReward: async (questId) => {
    const s = get();
    const q = s.quests.find((item) => item.id === questId);
    if (!q || q.status !== 'completed') return;

    const claimedQuest: DynamicQuest = { ...q, status: 'claimed' };
    set({
      quests: s.quests.map((item) => (item.id === questId ? claimedQuest : item)),
    });
    get().gainRewards({
      gold: q.rewardGold,
      cubes: q.rewardCubes,
      exp: q.rewardExp,
    });
    soundFX.cubeJackpot();
    get().pushToast(
      `퀘스트 완료! +${q.rewardCubes} 큐브, +${q.rewardGold.toLocaleString()} G, +${q.rewardExp} EXP 획득!`,
      'gold'
    );
    await syncQuestStatus(s.playerId, claimedQuest, 'complete');
  },

  refreshBackendHealth: async () => {
    const health = await fetchHealth();
    set({ llmStatus: health });
  },

  saveToServer: async () => {
    const s = get();
    const payload: SavePayload = {
      player_id: s.playerId,
      player_name: s.playerName,
      job_id: s.jobId,
      level: s.level,
      exp: s.exp,
      exp_to_next: s.expToNext,
      hp: Math.round(s.hp),
      mp: Math.round(s.mp),
      stat_points: s.statPoints,
      stats: s.stats,
      gold: s.gold,
      cubes: s.cubes,
      hp_potions: s.hpPotions,
      mp_potions: s.mpPotions,
      current_map: s.currentMap,
      equipped: s.equipped,
      inventory: s.inventory,
      quests: s.quests,
      total_kills: s.totalKills,
      cubes_used: s.cubesUsed,
    };

    const res = await saveCharacterToBackend(payload);
    // Also mirror in localStorage for instant resilience
    try {
      localStorage.setItem('jjaple_save_v1', JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }

    if (res.ok) {
      set({ saveStatus: `SQLite 저장 완료 (${new Date().toLocaleTimeString('ko-KR')})` });
      s.pushToast('SQLite DB에 캐릭터·인벤토리·잠재능력 장비가 저장되었습니다!', 'gold');
    } else {
      set({ saveStatus: '로컬 백업 완료 (백엔드 오프라인)' });
      s.pushToast('백엔드 미연결로 브라우저 로컬 백업에 저장했습니다.', 'info');
    }
  },

  loadFromServer: async () => {
    const s = get();
    let loaded = await loadCharacterFromBackend(s.playerId);
    let sourceLabel = 'SQLite DB';

    if (!loaded) {
      try {
        const raw = localStorage.getItem('jjaple_save_v1');
        if (raw) {
          loaded = JSON.parse(raw) as SavePayload;
          sourceLabel = '로컬 백업';
        }
      } catch {
        loaded = null;
      }
    }

    if (!loaded) {
      s.pushToast('저장된 세이브 데이터가 없습니다.', 'info');
      return false;
    }

    set({
      playerName: loaded.player_name,
      jobId: loaded.job_id,
      hasChosenJob: true,
      level: loaded.level,
      exp: loaded.exp,
      expToNext: loaded.exp_to_next,
      hp: loaded.hp,
      mp: loaded.mp,
      statPoints: loaded.stat_points,
      stats: loaded.stats,
      gold: loaded.gold,
      cubes: loaded.cubes,
      hpPotions: loaded.hp_potions,
      mpPotions: loaded.mp_potions,
      currentMap: loaded.current_map,
      equipped: loaded.equipped,
      inventory: loaded.inventory,
      quests: loaded.quests ?? [],
      totalKills: loaded.total_kills ?? 0,
      cubesUsed: loaded.cubes_used ?? 0,
      selectedCubeItemUid: loaded.equipped.weapon?.uid ?? loaded.inventory[0]?.uid ?? null,
      cubePreview: null,
      activeModal: null,
    });
    soundFX.loot();
    s.pushToast(`${sourceLabel}에서 [${loaded.player_name} · Lv.${loaded.level}] 데이터를 불러왔습니다!`, 'gold');
    return true;
  },
}));
