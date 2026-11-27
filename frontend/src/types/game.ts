export type JobBranch = 'WARRIOR' | 'MAGE' | 'ARCHER' | 'THIEF';

export type MainStatType = 'STR' | 'INT' | 'DEX' | 'LUK';

export type EffectShapeType = 'SLASH' | 'BEAM' | 'EXPLOSION' | 'ORB' | 'RAIN' | 'GLITCH';

export type EffectMotif =
  | 'blade_arc'
  | 'crimson_cleave'
  | 'holy_cross'
  | 'dragon_spiral'
  | 'soul_ring'
  | 'inferno_nova'
  | 'frost_crystal'
  | 'thunder_bolt'
  | 'arcane_rune'
  | 'phantom_skull'
  | 'gale_feather'
  | 'rail_pierce'
  | 'venom_mist'
  | 'star_comet'
  | 'mecha_missile'
  | 'shadow_shuriken'
  | 'phantom_cards'
  | 'crimson_petals'
  | 'cyber_matrix'
  | 'chaos_dice';

export type SkillSlot = 'Z' | 'X' | 'C' | 'V';

export interface BalancedSkillSpec {
  slot: SkillSlot;
  keyLabel: string;
  roleLabel: string;
  multiplierPerHit: number; // e.g., 1.4 = 140%
  hits: number;
  cooldown: number; // seconds
  mpCost: number;
  rangeX: number;
  rangeY: number;
  isFullScreen?: boolean;
  isBuff?: boolean;
  buffDuration?: number;
  buffAtkPct?: number;
  buffCritRate?: number;
  buffCritDmg?: number;
}

export interface JobSkillFlavor {
  name: string;
  description: string;
}

export interface JobEffectConfig {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shapeType: EffectShapeType;
  motif: EffectMotif;
  particleCount: number;
  trailLength: number;
  afterimageColor: string;
  glowIntensity: number;
}

export interface JobVisualStyle {
  hairColor: string;
  outfitPrimary: string;
  outfitSecondary: string;
  weaponType: 'sword' | 'greatsword' | 'hammer' | 'spear' | 'orb_blade' | 'staff' | 'wand' | 'bow' | 'crossbow' | 'gun' | 'dagger' | 'cane' | 'dual_blade' | 'katana' | 'cards';
  auraColor: string;
}

export interface JobDefinition {
  id: string;
  name: string;
  englishName: string;
  branch: JobBranch;
  branchLabel: string;
  mainStat: MainStatType;
  tagline: string;
  description: string;
  effectConfig: JobEffectConfig;
  visual: JobVisualStyle;
  skills: Record<SkillSlot, JobSkillFlavor>;
}

export type EquipSlot = 'weapon' | 'top' | 'bottom' | 'accessory';

export type PotentialGrade = 'rare' | 'epic' | 'unique' | 'legendary';

export type PotentialStatType =
  | 'atkPct'
  | 'strPct'
  | 'dexPct'
  | 'intPct'
  | 'lukPct'
  | 'allStatPct'
  | 'bossDmgPct'
  | 'critRate'
  | 'critDmg'
  | 'ignoreDef';

export interface PotentialLine {
  stat: PotentialStatType;
  value: number;
  label: string;
  isPrime: boolean; // High-value valid/prime line ("이탈/핵심 유효")
}

export interface EquipItem {
  uid: string;
  templateId: string;
  name: string;
  slot: EquipSlot;
  levelReq: number;
  baseAtk: number;
  baseMainStat: number;
  baseHp: number;
  grade: PotentialGrade;
  potentials: PotentialLine[];
  pityCount: number; // 0..5 consecutive non-tier-ups
  iconColor: string;
}

export interface StatsAllocation {
  STR: number;
  DEX: number;
  INT: number;
  LUK: number;
}

export interface ComputedStats {
  totalSTR: number;
  totalDEX: number;
  totalINT: number;
  totalLUK: number;
  mainStatValue: number;
  baseAtk: number;
  atkPct: number;
  totalAtk: number;
  critRate: number;
  critDmg: number;
  bossDmgPct: number;
  ignoreDef: number;
  maxHp: number;
  maxMp: number;
  combatPower: number;
}

export type MapId = 'town' | 'meadow' | 'abyss' | 'boss';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  width: number;
  isGround?: boolean;
}

export interface LadderDef {
  id: string;
  x: number;
  topY: number;
  bottomY: number;
}

export interface PortalDef {
  id: string;
  x: number;
  y: number;
  targetMap: MapId;
  targetX: number;
  targetY: number;
  label: string;
  color: string;
}

export interface NpcPlacement {
  id: 'blacksmith_vulcan' | 'guildmaster_aria';
  name: string;
  title: string;
  x: number;
  y: number;
  primaryColor: string;
  accentColor: string;
  greetingHint: string;
}

export interface MonsterSpawnDef {
  monsterId: string;
  x: number;
  y: number;
  patrolMinX: number;
  patrolMaxX: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  isSafeZone: boolean;
  recommendedLevel: number;
  skyTop: string;
  skyBottom: string;
  hillColorFar: string;
  hillColorNear: string;
  platformTopColor: string;
  platformBodyColor: string;
  ambientParticleColor: string;
  spawnX: number;
  spawnY: number;
  platforms: PlatformDef[];
  ladders: LadderDef[];
  portals: PortalDef[];
  npcs: NpcPlacement[];
  spawns: MonsterSpawnDef[];
}

export interface MonsterTemplate {
  id: string;
  name: string;
  level: number;
  maxHp: number;
  atk: number;
  exp: number;
  goldMin: number;
  goldMax: number;
  width: number;
  height: number;
  speed: number;
  isBoss?: boolean;
  respawnTime: number; // seconds
  bodyColor: string;
  accentColor: string;
  eyeColor: string;
  shape: 'slime' | 'mushroom' | 'stump' | 'knight' | 'golem' | 'reaper' | 'balrog';
  cubeDropChance: number;
  equipDropChance: number;
  potionDropChance: number;
}

export interface DynamicQuest {
  id: string;
  npcId: 'blacksmith_vulcan' | 'guildmaster_aria';
  npcName: string;
  title: string;
  description: string;
  questType: 'hunt' | 'collect' | 'boss';
  targetMonsterId: string;
  targetName: string;
  targetCount: number;
  currentCount: number;
  rewardGold: number;
  rewardCubes: number;
  rewardExp: number;
  status: 'offered' | 'active' | 'completed' | 'claimed';
  flavorQuote?: string;
}

export interface NpcChatMessage {
  id: string;
  role: 'user' | 'npc';
  text: string;
  timestamp: number;
  provider?: string;
}

export interface CubeRollPreview {
  itemUid: string;
  beforeGrade: PotentialGrade;
  beforePotentials: PotentialLine[];
  afterGrade: PotentialGrade;
  afterPotentials: PotentialLine[];
  tieredUp: boolean;
  wasPityGuaranteed: boolean;
  primeCount: number;
  isJackpot: boolean;
  newPityCount: number;
}

export interface SavePayload {
  player_id: string;
  player_name: string;
  job_id: string;
  level: number;
  exp: number;
  exp_to_next: number;
  hp: number;
  mp: number;
  stat_points: number;
  stats: StatsAllocation;
  gold: number;
  cubes: number;
  hp_potions: number;
  mp_potions: number;
  current_map: MapId;
  equipped: Record<EquipSlot, EquipItem | null>;
  inventory: EquipItem[];
  quests: DynamicQuest[];
  total_kills: number;
  cubes_used: number;
}
