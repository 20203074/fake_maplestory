import {
  CubeRollPreview,
  EquipItem,
  EquipSlot,
  MainStatType,
  PotentialGrade,
  PotentialLine,
  PotentialStatType,
} from '../types/game';

export const GRADE_ORDER: PotentialGrade[] = ['rare', 'epic', 'unique', 'legendary'];

export const GRADE_META: Record<
  PotentialGrade,
  { label: string; eng: string; color: string; bg: string; border: string; glow: string }
> = {
  rare: {
    label: '레어',
    eng: 'RARE',
    color: '#38bdf8',
    bg: 'rgba(14, 165, 233, 0.16)',
    border: '#38bdf8',
    glow: '0 0 14px rgba(56, 189, 248, 0.45)',
  },
  epic: {
    label: '에픽',
    eng: 'EPIC',
    color: '#c084fc',
    bg: 'rgba(168, 85, 247, 0.18)',
    border: '#a855f7',
    glow: '0 0 18px rgba(168, 85, 247, 0.55)',
  },
  unique: {
    label: '유니크',
    eng: 'UNIQUE',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.2)',
    border: '#f59e0b',
    glow: '0 0 22px rgba(251, 191, 36, 0.65)',
  },
  legendary: {
    label: '레전드리',
    eng: 'LEGENDARY',
    color: '#4ade80',
    bg: 'rgba(34, 197, 94, 0.22)',
    border: '#22c55e',
    glow: '0 0 26px rgba(74, 222, 128, 0.78)',
  },
};

export const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: '무기',
  top: '상의',
  bottom: '하의',
  accessory: '장신구',
};

/**
 * 혜자 큐브 확률 상수:
 * - 큐브 1회당 등업 확률 20%
 * - 5회 연속 미승급 시 다음 1회 100% 확정 승급 (천장 게이지 5/5)
 */
export const CUBE_TIER_UP_CHANCE = 0.2;
export const CUBE_PITY_THRESHOLD = 5;

interface PotentialPoolEntry {
  stat: PotentialStatType;
  weight: number;
  values: Record<PotentialGrade, [number, number]>; // [min, max]
  format: (val: number) => string;
  isPrimeOption: boolean;
}

/**
 * 유효 옵션 위주 가중치 테이블:
 * 공격력 %, 주스탯 %, 올스탯 %, 보스 데미지 %, 크리티컬 확률/데미지, 방어율 무시 등 핵심 유효 옵션이
 * 압도적으로 높은 확률로 3줄 등장하도록 설계!
 */
const POTENTIAL_POOL: PotentialPoolEntry[] = [
  {
    stat: 'atkPct',
    weight: 22,
    values: { rare: [4, 6], epic: [7, 10], unique: [11, 15], legendary: [16, 24] },
    format: (v) => `공격력 +${v}%`,
    isPrimeOption: true,
  },
  {
    stat: 'bossDmgPct',
    weight: 18,
    values: { rare: [8, 12], epic: [15, 22], unique: [25, 35], legendary: [38, 50] },
    format: (v) => `보스 데미지 +${v}%`,
    isPrimeOption: true,
  },
  {
    stat: 'critDmg',
    weight: 16,
    values: { rare: [4, 7], epic: [8, 12], unique: [13, 18], legendary: [20, 30] },
    format: (v) => `크리티컬 데미지 +${v}%`,
    isPrimeOption: true,
  },
  {
    stat: 'critRate',
    weight: 13,
    values: { rare: [5, 8], epic: [9, 13], unique: [14, 20], legendary: [22, 30] },
    format: (v) => `크리티컬 확률 +${v}%`,
    isPrimeOption: true,
  },
  {
    stat: 'allStatPct',
    weight: 15,
    values: { rare: [3, 5], epic: [6, 9], unique: [10, 14], legendary: [15, 21] },
    format: (v) => `올스탯 +${v}%`,
    isPrimeOption: true,
  },
  {
    stat: 'strPct',
    weight: 7,
    values: { rare: [4, 6], epic: [7, 10], unique: [11, 15], legendary: [16, 22] },
    format: (v) => `STR +${v}%`,
    isPrimeOption: false,
  },
  {
    stat: 'dexPct',
    weight: 7,
    values: { rare: [4, 6], epic: [7, 10], unique: [11, 15], legendary: [16, 22] },
    format: (v) => `DEX +${v}%`,
    isPrimeOption: false,
  },
  {
    stat: 'intPct',
    weight: 7,
    values: { rare: [4, 6], epic: [7, 10], unique: [11, 15], legendary: [16, 22] },
    format: (v) => `INT +${v}%`,
    isPrimeOption: false,
  },
  {
    stat: 'lukPct',
    weight: 7,
    values: { rare: [4, 6], epic: [7, 10], unique: [11, 15], legendary: [16, 22] },
    format: (v) => `LUK +${v}%`,
    isPrimeOption: false,
  },
  {
    stat: 'ignoreDef',
    weight: 9,
    values: { rare: [10, 15], epic: [18, 25], unique: [28, 36], legendary: [40, 50] },
    format: (v) => `몬스터 방어율 무시 +${v}%`,
    isPrimeOption: false,
  },
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function rollSinglePotentialLine(
  grade: PotentialGrade,
  preferredMainStat?: MainStatType,
  isFirstLine = false
): PotentialLine {
  // Boost preferred main stat heavily so rolling feels super generous & tailored!
  const mainStatKey: PotentialStatType | null =
    preferredMainStat === 'STR'
      ? 'strPct'
      : preferredMainStat === 'DEX'
      ? 'dexPct'
      : preferredMainStat === 'INT'
      ? 'intPct'
      : preferredMainStat === 'LUK'
      ? 'lukPct'
      : null;

  const weighted = POTENTIAL_POOL.map((entry) => {
    let w = entry.weight;
    if (mainStatKey && entry.stat === mainStatKey) {
      w += 22; // Strong bonus weight for the player's own main stat!
    }
    if (isFirstLine && entry.isPrimeOption) {
      w *= 1.35;
    }
    return { entry, w };
  });

  const totalW = weighted.reduce((acc, item) => acc + item.w, 0);
  let r = Math.random() * totalW;
  let picked = weighted[0].entry;
  for (const item of weighted) {
    r -= item.w;
    if (r <= 0) {
      picked = item.entry;
      break;
    }
  }

  const [minV, maxV] = picked.values[grade];
  const value = randInt(minV, maxV);
  const isMainStatMatch = mainStatKey !== null && picked.stat === mainStatKey;
  // Prime ("이탈/유효") line: ATK%, Boss%, CritDmg%, AllStat%, or player's own MainStat% with top-half roll!
  const isHighRoll = value >= Math.ceil((minV + maxV) / 2);
  const isPrime =
    (picked.stat === 'atkPct' ||
      picked.stat === 'bossDmgPct' ||
      picked.stat === 'critDmg' ||
      picked.stat === 'allStatPct' ||
      isMainStatMatch) &&
    (isHighRoll || grade === 'legendary' || grade === 'unique');

  return {
    stat: picked.stat,
    value,
    label: picked.format(value),
    isPrime,
  };
}

export function rollThreePotentials(grade: PotentialGrade, mainStat?: MainStatType): PotentialLine[] {
  return [
    rollSinglePotentialLine(grade, mainStat, true),
    rollSinglePotentialLine(grade, mainStat, false),
    rollSinglePotentialLine(grade, mainStat, false),
  ];
}

export function rollGenerousCube(item: EquipItem, mainStat?: MainStatType): CubeRollPreview {
  const currentIdx = GRADE_ORDER.indexOf(item.grade);
  const canTierUp = currentIdx < GRADE_ORDER.length - 1;

  let tieredUp = false;
  let wasPityGuaranteed = false;
  let newPityCount = item.pityCount;
  let afterGrade: PotentialGrade = item.grade;

  if (canTierUp) {
    if (item.pityCount >= CUBE_PITY_THRESHOLD) {
      // 100% Guaranteed Pity Tier-Up!
      tieredUp = true;
      wasPityGuaranteed = true;
      afterGrade = GRADE_ORDER[currentIdx + 1];
      newPityCount = 0;
    } else if (Math.random() < CUBE_TIER_UP_CHANCE) {
      // Generous 20% natural tier-up!
      tieredUp = true;
      afterGrade = GRADE_ORDER[currentIdx + 1];
      newPityCount = 0;
    } else {
      newPityCount = Math.min(CUBE_PITY_THRESHOLD, item.pityCount + 1);
    }
  } else {
    newPityCount = 0;
  }

  const afterPotentials = rollThreePotentials(afterGrade, mainStat);
  const primeCount = afterPotentials.filter((p) => p.isPrime).length;
  // Celebration triggers on ANY tier-up OR 2+ valid prime lines ("이탈 옵션")!
  const isJackpot = tieredUp || primeCount >= 2;

  return {
    itemUid: item.uid,
    beforeGrade: item.grade,
    beforePotentials: item.potentials,
    afterGrade,
    afterPotentials,
    tieredUp,
    wasPityGuaranteed,
    primeCount,
    isJackpot,
    newPityCount,
  };
}

interface EquipTemplate {
  templateId: string;
  name: string;
  slot: EquipSlot;
  levelReq: number;
  baseAtk: number;
  baseMainStat: number;
  baseHp: number;
  iconColor: string;
}

export const EQUIP_TEMPLATES: EquipTemplate[] = [
  // Weapons
  { templateId: 'wpn_novice', name: '초보자 별빛 무기', slot: 'weapon', levelReq: 1, baseAtk: 32, baseMainStat: 10, baseHp: 60, iconColor: '#38bdf8' },
  { templateId: 'wpn_meadow', name: '버섯왕의 정령 무기', slot: 'weapon', levelReq: 5, baseAtk: 64, baseMainStat: 20, baseHp: 120, iconColor: '#4ade80' },
  { templateId: 'wpn_abyss', name: '아케인 셰이드 무기', slot: 'weapon', levelReq: 12, baseAtk: 135, baseMainStat: 42, baseHp: 240, iconColor: '#c084fc' },
  { templateId: 'wpn_balrog', name: '제네시스 크림슨 무기', slot: 'weapon', levelReq: 18, baseAtk: 240, baseMainStat: 80, baseHp: 420, iconColor: '#ef4444' },
  // Tops
  { templateId: 'top_novice', name: '모험가의 수련 상의', slot: 'top', levelReq: 1, baseAtk: 10, baseMainStat: 14, baseHp: 140, iconColor: '#60a5fa' },
  { templateId: 'top_meadow', name: '초원 수호자 튜닉', slot: 'top', levelReq: 5, baseAtk: 20, baseMainStat: 28, baseHp: 280, iconColor: '#34d399' },
  { templateId: 'top_abyss', name: '심연의 별빛 아머', slot: 'top', levelReq: 12, baseAtk: 42, baseMainStat: 56, baseHp: 560, iconColor: '#a855f7' },
  { templateId: 'top_balrog', name: '파멸 군주의 흉갑', slot: 'top', levelReq: 18, baseAtk: 75, baseMainStat: 95, baseHp: 980, iconColor: '#f59e0b' },
  // Bottoms
  { templateId: 'bot_novice', name: '모험가의 수련 하의', slot: 'bottom', levelReq: 1, baseAtk: 8, baseMainStat: 12, baseHp: 120, iconColor: '#818cf8' },
  { templateId: 'bot_meadow', name: '초원 질풍 각반', slot: 'bottom', levelReq: 5, baseAtk: 18, baseMainStat: 24, baseHp: 240, iconColor: '#22c55e' },
  { templateId: 'bot_abyss', name: '심연의 궤도 각반', slot: 'bottom', levelReq: 12, baseAtk: 38, baseMainStat: 50, baseHp: 500, iconColor: '#e879f9' },
  { templateId: 'bot_balrog', name: '파멸 군주의 각반', slot: 'bottom', levelReq: 18, baseAtk: 68, baseMainStat: 85, baseHp: 860, iconColor: '#f97316' },
  // Accessories
  { templateId: 'acc_novice', name: '행운의 메이플 펜던트', slot: 'accessory', levelReq: 1, baseAtk: 14, baseMainStat: 15, baseHp: 90, iconColor: '#fbbf24' },
  { templateId: 'acc_meadow', name: '주황버섯 루비 링', slot: 'accessory', levelReq: 5, baseAtk: 28, baseMainStat: 30, baseHp: 180, iconColor: '#fb923c' },
  { templateId: 'acc_abyss', name: '칠흑의 별빛 이어링', slot: 'accessory', levelReq: 12, baseAtk: 62, baseMainStat: 64, baseHp: 380, iconColor: '#22d3ee' },
  { templateId: 'acc_balrog', name: '발록의 불멸 코어 링', slot: 'accessory', levelReq: 18, baseAtk: 118, baseMainStat: 115, baseHp: 700, iconColor: '#4ade80' },
];

export function createEquipFromTemplate(
  templateId: string,
  grade: PotentialGrade,
  mainStat?: MainStatType
): EquipItem {
  const tpl = EQUIP_TEMPLATES.find((t) => t.templateId === templateId) ?? EQUIP_TEMPLATES[0];
  return {
    uid: `eq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: tpl.templateId,
    name: tpl.name,
    slot: tpl.slot,
    levelReq: tpl.levelReq,
    baseAtk: tpl.baseAtk,
    baseMainStat: tpl.baseMainStat,
    baseHp: tpl.baseHp,
    grade,
    potentials: rollThreePotentials(grade, mainStat),
    pityCount: 0,
    iconColor: tpl.iconColor,
  };
}

export function createStarterEquipment(mainStat: MainStatType): Record<EquipSlot, EquipItem> {
  return {
    weapon: createEquipFromTemplate('wpn_novice', 'epic', mainStat),
    top: createEquipFromTemplate('top_novice', 'rare', mainStat),
    bottom: createEquipFromTemplate('bot_novice', 'rare', mainStat),
    accessory: createEquipFromTemplate('acc_novice', 'rare', mainStat),
  };
}

export function generateMonsterDropEquip(monsterLevel: number, isBoss: boolean, mainStat: MainStatType): EquipItem {
  const tierPrefix = isBoss ? 'balrog' : monsterLevel >= 12 ? 'abyss' : monsterLevel >= 5 ? 'meadow' : 'novice';
  const candidates = EQUIP_TEMPLATES.filter((t) => t.templateId.endsWith(tierPrefix));
  const tpl = candidates[Math.floor(Math.random() * candidates.length)] ?? EQUIP_TEMPLATES[0];

  let grade: PotentialGrade = 'rare';
  const r = Math.random();
  if (isBoss) {
    grade = r < 0.25 ? 'legendary' : r < 0.72 ? 'unique' : 'epic';
  } else if (monsterLevel >= 12) {
    grade = r < 0.12 ? 'unique' : r < 0.55 ? 'epic' : 'rare';
  } else {
    grade = r < 0.3 ? 'epic' : 'rare';
  }

  return createEquipFromTemplate(tpl.templateId, grade, mainStat);
}
