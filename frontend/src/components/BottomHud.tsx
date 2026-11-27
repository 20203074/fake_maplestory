import React from 'react';
import {
  Backpack,
  BarChart3,
  Box,
  Coins,
  FlaskConical,
  Sparkles,
  Hand,
  Zap,
} from 'lucide-react';
import { BALANCED_SKILL_SPECS, getJobById } from '../data/jobs';
import { useGameStore } from '../store/useGameStore';
import { SkillSlot } from '../types/game';

export const BottomHud: React.FC = () => {
  const {
    playerName,
    jobId,
    level,
    exp,
    expToNext,
    hp,
    mp,
    gold,
    cubes,
    hpPotions,
    mpPotions,
    statPoints,
    skillCooldowns,
    buffRemaining,
    nearbyInteractable,
    getComputedStats,
    toggleModal,
    usePotion,
  } = useGameStore();

  const job = getJobById(jobId);
  const stats = getComputedStats();

  const triggerSkill = (slot: SkillSlot) => {
    window.dispatchEvent(new CustomEvent('jjaple:trigger-skill', { detail: slot }));
  };

  const triggerLoot = () => {
    window.dispatchEvent(new Event('jjaple:loot'));
  };

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 px-3 pb-3 flex flex-col items-center gap-2">
      {/* Contextual Interaction Prompt (Portal / AI NPC) */}
      {nearbyInteractable && (
        <div className="px-4 py-1.5 rounded-full bg-slate-950/90 border border-amber-400/80 text-amber-200 text-xs font-bold shadow-lg animate-bounce">
          {nearbyInteractable.label}
        </div>
      )}

      {/* Active [V] Buff Bar */}
      {buffRemaining > 0 && (
        <div className="px-3.5 py-1 rounded-full bg-purple-950/90 border border-fuchsia-400/70 text-fuchsia-200 text-xs font-bold flex items-center gap-2 shadow-lg">
          <Zap className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
          <span>{job.skills.V.name} 폭주 중! (공격력+35% · 크리+25% · 크뎀+35%)</span>
          <span className="text-amber-300 font-black">{buffRemaining.toFixed(1)}s</span>
        </div>
      )}

      {/* Main Maple-inspired HUD Dock */}
      <div className="pointer-events-auto w-full max-w-5xl bg-slate-950/92 backdrop-blur-md border border-slate-700/90 rounded-2xl p-2.5 shadow-2xl flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Character Badge + HP/MP Bars */}
          <div className="flex items-center gap-3 min-w-[260px] flex-1">
            <div
              className="w-12 h-12 rounded-xl flex flex-col items-center justify-center border-2 shrink-0 shadow-inner"
              style={{
                borderColor: job.effectConfig.primaryColor,
                background: `linear-gradient(135deg, ${job.effectConfig.accentColor}66, #0f172a)`,
              }}
            >
              <span className="text-[10px] font-bold text-amber-300 leading-none">Lv</span>
              <span className="font-display text-xl text-white leading-tight">{level}</span>
            </div>

            <div className="flex-1 min-w-[170px] flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-game text-white">{playerName}</span>
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                    style={{
                      color: job.effectConfig.primaryColor,
                      backgroundColor: `${job.effectConfig.primaryColor}22`,
                    }}
                  >
                    {job.name}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-amber-300">
                  전투력 {stats.combatPower.toLocaleString()}
                </span>
              </div>

              {/* HP Bar */}
              <div className="relative h-4 bg-slate-900 rounded-md overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-red-400 transition-all duration-150"
                  style={{ width: `${Math.min(100, (hp / stats.maxHp) * 100)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white drop-shadow">
                  HP {Math.round(hp).toLocaleString()} / {stats.maxHp.toLocaleString()}
                </span>
              </div>

              {/* MP Bar */}
              <div className="relative h-3.5 bg-slate-900 rounded-md overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all duration-150"
                  style={{ width: `${Math.min(100, (mp / stats.maxMp) * 100)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white drop-shadow">
                  MP {Math.round(mp).toLocaleString()} / {stats.maxMp.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Center: 4 Balanced Skills Quickslot [Z][X][C][V] */}
          <div className="flex items-center gap-1.5">
            {(['Z', 'X', 'C', 'V'] as SkillSlot[]).map((slot) => {
              const spec = BALANCED_SKILL_SPECS[slot];
              const flavor = job.skills[slot];
              const cd = skillCooldowns[slot];
              const cdPct = spec.cooldown > 0 ? Math.min(100, (cd / spec.cooldown) * 100) : 0;

              return (
                <button
                  key={slot}
                  onClick={() => triggerSkill(slot)}
                  title={`${flavor.name} — ${flavor.description} (MP ${spec.mpCost}, 쿨타임 ${spec.cooldown}s)`}
                  className="relative w-13 h-13 rounded-xl border border-slate-600 bg-slate-900 hover:brightness-125 active:scale-95 transition overflow-hidden flex flex-col items-center justify-center cursor-pointer"
                  style={{
                    borderColor: cd > 0 ? '#475569' : job.effectConfig.primaryColor,
                    boxShadow: cd > 0 ? 'none' : `0 0 10px ${job.effectConfig.primaryColor}44`,
                  }}
                >
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-slate-950"
                    style={{
                      background: `linear-gradient(135deg, ${job.effectConfig.secondaryColor}, ${job.effectConfig.primaryColor})`,
                    }}
                  >
                    {slot}
                  </div>
                  <span className="text-[9px] font-bold text-slate-200 mt-0.5 px-1 truncate w-full text-center">
                    {slot === 'Z' ? '3연타' : slot === 'X' ? '관통기' : slot === 'C' ? '광역기' : '폭주버프'}
                  </span>

                  {/* Cooldown sweep overlay */}
                  {cd > 0 && (
                    <div
                      className="absolute inset-0 bg-slate-950/75 flex items-center justify-center text-xs font-black text-amber-300"
                      style={{
                        clipPath: `inset(${100 - cdPct}% 0 0 0)`,
                      }}
                    >
                      {cd.toFixed(1)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Potions, Loot, Gold/Cubes, Menu Shortcuts */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* HP / MP Potions */}
            <button
              onClick={() => usePotion('hp')}
              className="w-11 h-12 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/50 flex flex-col items-center justify-center cursor-pointer"
              title="[1] HP 포션 사용"
            >
              <span className="text-[9px] font-black text-rose-300">[1]HP</span>
              <FlaskConical className="w-3.5 h-3.5 text-rose-400" />
              <span className="text-[10px] font-bold text-white">{hpPotions}</span>
            </button>

            <button
              onClick={() => usePotion('mp')}
              className="w-11 h-12 rounded-xl bg-blue-950/70 hover:bg-blue-900/80 border border-blue-500/50 flex flex-col items-center justify-center cursor-pointer"
              title="[2] MP 포션 사용"
            >
              <span className="text-[9px] font-black text-sky-300">[2]MP</span>
              <FlaskConical className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-[10px] font-bold text-white">{mpPotions}</span>
            </button>

            <button
              onClick={triggerLoot}
              className="w-11 h-12 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-600 flex flex-col items-center justify-center cursor-pointer"
              title="[E] 주변 아이템 줍기"
            >
              <span className="text-[9px] font-black text-amber-300">[E]</span>
              <Hand className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-[9px] font-bold text-slate-200">루팅</span>
            </button>

            <div className="h-9 w-px bg-slate-700 mx-0.5 hidden sm:block" />

            {/* Menu Buttons: Stats [S], Inventory [I], Cube [U] */}
            <button
              onClick={() => toggleModal('stats')}
              className="relative px-2.5 h-12 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 flex flex-col items-center justify-center cursor-pointer"
              title="[S] 캐릭터 스탯"
            >
              <BarChart3 className="w-4 h-4 text-sky-300" />
              <span className="text-[10px] font-bold text-slate-200">[S]스탯</span>
              {statPoints > 0 && (
                <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black animate-pulse">
                  +{statPoints}
                </span>
              )}
            </button>

            <button
              onClick={() => toggleModal('inventory')}
              className="px-2.5 h-12 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 flex flex-col items-center justify-center cursor-pointer"
              title="[I] 장비 / 인벤토리"
            >
              <Backpack className="w-4 h-4 text-emerald-300" />
              <span className="text-[10px] font-bold text-slate-200">[I]장비</span>
            </button>

            <button
              onClick={() => toggleModal('cube')}
              className="relative px-3 h-12 rounded-xl bg-gradient-to-br from-purple-700/80 to-fuchsia-700/80 hover:brightness-115 border border-fuchsia-400/80 flex flex-col items-center justify-center shadow-lg shadow-purple-500/25 cursor-pointer"
              title="[U] 혜자 블랙 큐브 잠재능력 재설정"
            >
              <div className="flex items-center gap-1">
                <Box className="w-4 h-4 text-amber-300" />
                <span className="text-xs font-black text-amber-200">{cubes}</span>
              </div>
              <span className="text-[10px] font-black text-white">[U]혜자큐브</span>
            </button>
          </div>
        </div>

        {/* Bottom Slim EXP Bar + Gold + Controls Guide */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-lime-400 transition-all duration-300"
              style={{ width: `${Math.min(100, (exp / expToNext) * 100)}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-slate-950/90 mix-blend-normal drop-shadow-[0_0_2px_rgba(255,255,255,0.8)]">
              EXP {exp.toLocaleString()} / {expToNext.toLocaleString()} ({Math.floor((exp / expToNext) * 100)}%)
            </span>
          </div>

          <div className="flex items-center gap-1 text-xs font-black text-amber-300 shrink-0">
            <Coins className="w-3.5 h-3.5" />
            <span>{gold.toLocaleString()} G</span>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[10px] text-slate-400 shrink-0">
            <span>이동 ←→</span>
            <span>점프/2단 Space</span>
            <span>하향점프 ↓+Space</span>
            <span>사다리/포탈 ↑</span>
            <span>대화 F</span>
          </div>
        </div>
      </div>
    </div>
  );
};
