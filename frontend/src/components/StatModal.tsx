import React from 'react';
import { X, Sparkles, Zap, Shield, Swords } from 'lucide-react';
import { BALANCED_SKILL_SPECS, getJobById } from '../data/jobs';
import { useGameStore } from '../store/useGameStore';
import { MainStatType, SkillSlot } from '../types/game';

export const StatModal: React.FC = () => {
  const {
    playerName,
    jobId,
    level,
    statPoints,
    stats,
    totalKills,
    cubesUsed,
    allocateStat,
    autoAllocateStats,
    getComputedStats,
    setActiveModal,
  } = useGameStore();

  const job = getJobById(jobId);
  const computed = getComputedStats();

  const statRows: { key: MainStatType; label: string; base: number; total: number; color: string }[] = [
    { key: 'STR', label: 'STR (힘)', base: stats.STR, total: computed.totalSTR, color: 'text-orange-400' },
    { key: 'DEX', label: 'DEX (민첩)', base: stats.DEX, total: computed.totalDEX, color: 'text-emerald-400' },
    { key: 'INT', label: 'INT (지력)', base: stats.INT, total: computed.totalINT, color: 'text-sky-400' },
    { key: 'LUK', label: 'LUK (행운)', base: stats.LUK, total: computed.totalLUK, color: 'text-purple-400' },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            <h2 className="font-game text-lg text-white">캐릭터 스탯 &amp; 전투력 정보</h2>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[80vh] overflow-y-auto">
          {/* Left: Core Combat Power + AP Allocation */}
          <div className="flex flex-col gap-3">
            <div className="p-4 rounded-xl bg-gradient-to-br from-slate-950 to-indigo-950/60 border border-indigo-500/40">
              <div className="text-xs text-slate-400">
                Lv.{level} {playerName} ·{' '}
                <span style={{ color: job.effectConfig.primaryColor }} className="font-bold">
                  {job.name} ({job.branchLabel})
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-xs font-bold text-slate-300">종합 전투력</span>
                <span className="font-display text-3xl text-amber-300">
                  {computed.combatPower.toLocaleString()}
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-800 grid grid-cols-2 gap-1.5 text-xs">
                <div className="text-slate-400">
                  총 공격력: <span className="text-white font-bold">{computed.totalAtk.toLocaleString()}</span>
                </div>
                <div className="text-slate-400">
                  공격력 %: <span className="text-amber-300 font-bold">+{computed.atkPct}%</span>
                </div>
                <div className="text-slate-400">
                  크리 확률: <span className="text-rose-300 font-bold">{computed.critRate}%</span>
                </div>
                <div className="text-slate-400">
                  크리 데미지: <span className="text-rose-300 font-bold">+{computed.critDmg}%</span>
                </div>
                <div className="text-slate-400">
                  보스 데미지: <span className="text-fuchsia-300 font-bold">+{computed.bossDmgPct}%</span>
                </div>
                <div className="text-slate-400">
                  방어율 무시: <span className="text-sky-300 font-bold">{computed.ignoreDef}%</span>
                </div>
              </div>
            </div>

            {/* AP Stat Distribution */}
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">
                  잔여 AP: <span className="text-amber-300 font-black">{statPoints}</span>
                </span>
                <button
                  onClick={autoAllocateStats}
                  disabled={statPoints <= 0}
                  className="px-3 py-1 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 flex items-center gap-1 transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  자동 분배 ({job.mainStat})
                </button>
              </div>

              {statRows.map((row) => {
                const isMain = job.mainStat === row.key;
                return (
                  <div
                    key={row.key}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                      isMain ? 'bg-slate-900 border-amber-400/50' : 'bg-slate-900/40 border-slate-800'
                    }`}
                  >
                    <div>
                      <span className={`text-xs font-black ${row.color}`}>{row.label}</span>
                      {isMain && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold">
                          주스탯
                        </span>
                      )}
                      <div className="text-xs text-slate-300 mt-0.5">
                        <span className="font-bold text-white">{row.total.toLocaleString()}</span>
                        <span className="text-[11px] text-slate-500 ml-1">(기본 {row.base})</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => allocateStat(row.key, 1)}
                        disabled={statPoints <= 0}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        onClick={() => allocateStat(row.key, 5)}
                        disabled={statPoints <= 0}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-amber-300 cursor-pointer"
                      >
                        +5
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Balanced Skill Breakdown & Records */}
          <div className="flex flex-col gap-3">
            <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex-1">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-400" />
                  직업 스킬 (공정 밸런스 규격)
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                  전 직업 동일 계수
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {(['Z', 'X', 'C', 'V'] as SkillSlot[]).map((slot) => {
                  const spec = BALANCED_SKILL_SPECS[slot];
                  const flavor = job.skills[slot];
                  return (
                    <div key={slot} className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">
                          <span className="text-amber-300 mr-1">[{slot}]</span>
                          {flavor.name}
                        </span>
                        <span className="text-[10px] font-bold text-sky-300">
                          {spec.isBuff
                            ? `15초 지속 / 쿨 ${spec.cooldown}s`
                            : `${Math.round(spec.multiplierPerHit * 100)}% × ${spec.hits}타 / 쿨 ${spec.cooldown}s`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{flavor.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400">누적 몬스터 처치</span>
                <div className="font-black text-base text-emerald-300">{totalKills.toLocaleString()} 마리</div>
              </div>
              <div>
                <span className="text-slate-400">누적 큐브 사용</span>
                <div className="font-black text-base text-fuchsia-300">{cubesUsed.toLocaleString()} 회</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
