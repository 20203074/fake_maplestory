import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Swords, Shield, Zap, Flame, CheckCircle2, Play } from 'lucide-react';
import { BALANCED_SKILL_SPECS, JOB_BRANCHES, JOBS } from '../data/jobs';
import { EffectRenderer } from '../engine/EffectRenderer';
import { useGameStore } from '../store/useGameStore';
import { JobBranch, JobDefinition, SkillSlot } from '../types/game';

interface JobSelectScreenProps {
  isModal?: boolean;
  onClose?: () => void;
}

const EffectPreviewCanvas: React.FC<{ job: JobDefinition; triggerSlot: SkillSlot; triggerTick: number }> = ({
  job,
  triggerSlot,
  triggerTick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<EffectRenderer>(new EffectRenderer());

  useEffect(() => {
    const r = rendererRef.current;
    r.clear();
    const spec = BALANCED_SKILL_SPECS[triggerSlot];
    r.spawnSkillEffect(triggerSlot, job.effectConfig, 110, 145, 1, Math.min(260, spec.rangeX || 180), 95);
    if (triggerSlot !== 'V') {
      r.spawnHitSparks(250, 118, job.effectConfig, triggerSlot !== 'Z');
      r.spawnDamage(260, 86, triggerSlot === 'C' ? 999999 : triggerSlot === 'X' ? 248500 : 88420, triggerSlot !== 'Z');
    }
  }, [job, triggerSlot, triggerTick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    let t = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      rendererRef.current.update(dt);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#090d1a');
      grad.addColorStop(1, '#111827');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle floor
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, 152, canvas.width, 48);
      ctx.fillStyle = job.effectConfig.primaryColor;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, 152, canvas.width, 2);
      ctx.globalAlpha = 1;

      // Preview character silhouette
      const px = 105;
      const py = 152;
      rendererRef.current.drawBuffAura(ctx, px, py, job.effectConfig, t);

      ctx.fillStyle = job.visual.outfitPrimary;
      ctx.beginPath();
      ctx.roundRect(px - 12, py - 34, 24, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#ffedd5';
      ctx.beginPath();
      ctx.arc(px, py - 46, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = job.visual.hairColor;
      ctx.beginPath();
      ctx.arc(px, py - 50, 14.5, Math.PI, Math.PI * 2);
      ctx.fill();

      // Target dummy
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(245, py - 48, 34, 48, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.stroke();

      rendererRef.current.renderWorldEffects(ctx, 0, 0, canvas.width, canvas.height);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [job]);

  return (
    <canvas
      ref={canvasRef}
      width={390}
      height={196}
      className="w-full h-[185px] rounded-xl border border-slate-700/80 shadow-inner"
    />
  );
};

export const JobSelectScreen: React.FC<JobSelectScreenProps> = ({ isModal = false, onClose }) => {
  const { jobId, playerName, selectJob, loadFromServer, hasChosenJob } = useGameStore();
  const [branch, setBranch] = useState<JobBranch>('WARRIOR');
  const [selectedJob, setSelectedJob] = useState<JobDefinition>(
    JOBS.find((j) => j.id === jobId) ?? JOBS[0]
  );
  const [nameInput, setNameInput] = useState(playerName);
  const [previewSlot, setPreviewSlot] = useState<SkillSlot>('X');
  const [previewTick, setPreviewTick] = useState(0);

  const filteredJobs = JOBS.filter((j) => j.branch === branch);

  const handleSelectJobCard = (job: JobDefinition) => {
    setSelectedJob(job);
    setPreviewSlot('X');
    setPreviewTick((v) => v + 1);
  };

  const handleConfirm = () => {
    selectJob(selectedJob.id, nameInput, !hasChosenJob);
    onClose?.();
  };

  return (
    <div
      className={`${
        isModal
          ? 'fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4'
          : 'fixed inset-0 z-40 bg-gradient-to-br from-slate-950 via-indigo-950/70 to-slate-950 flex items-center justify-center p-4 overflow-y-auto'
      }`}
    >
      <div className="w-full max-w-6xl bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-950/90 via-slate-900 to-purple-950/80 border-b border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h1 className="font-display text-2xl tracking-wide bg-gradient-to-r from-amber-300 via-yellow-200 to-sky-300 bg-clip-text text-transparent">
                짭이플스토리 — 20대 직업 선택
              </h1>
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                전 직업 100% 공정 밸런스
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              20개 직업 모두 동일한 스킬 계수·쿨타임·타수를 공유합니다! 순수하게 가장 화려한 비주얼과 취향의 직업을 고르세요.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!hasChosenJob && (
              <button
                onClick={async () => {
                  const ok = await loadFromServer();
                  if (ok) onClose?.();
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40 transition cursor-pointer"
              >
                저장된 캐릭터 불러오기
              </button>
            )}
            {isModal && onClose && (
              <button
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 cursor-pointer"
              >
                닫기
              </button>
            )}
          </div>
        </div>

        {/* 4 Branch Tabs */}
        <div className="px-6 pt-4 grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {JOB_BRANCHES.map((b) => {
            const active = branch === b.id;
            return (
              <button
                key={b.id}
                onClick={() => {
                  setBranch(b.id);
                  const first = JOBS.find((j) => j.branch === b.id);
                  if (first) handleSelectJobCard(first);
                }}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-slate-800/95 border-amber-400/80 shadow-lg shadow-amber-500/10'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-game text-base text-white">{b.label} (5종)</span>
                  <span
                    className="text-[11px] font-black px-2 py-0.5 rounded-md"
                    style={{ backgroundColor: `${b.color}25`, color: b.color }}
                  >
                    {b.mainStat}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{b.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Main Body: Left 5 Job Cards, Right Live Effect Preview & Skill Details */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto">
          {/* 5 Job Cards in Selected Branch */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            {filteredJobs.map((job) => {
              const isSel = selectedJob.id === job.id;
              return (
                <button
                  key={job.id}
                  onClick={() => handleSelectJobCard(job)}
                  className={`p-3.5 rounded-xl border text-left transition relative overflow-hidden cursor-pointer ${
                    isSel
                      ? 'bg-slate-800/95 border-white/70 shadow-lg'
                      : 'bg-slate-900/70 border-slate-800 hover:bg-slate-800/60 hover:border-slate-600'
                  }`}
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1.5"
                    style={{ backgroundColor: job.effectConfig.primaryColor }}
                  />
                  <div className="pl-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-game text-base text-white">{job.name}</span>
                        <span className="text-[11px] text-slate-400">{job.englishName}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{job.tagline}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-black tracking-wider border"
                        style={{
                          color: job.effectConfig.primaryColor,
                          borderColor: `${job.effectConfig.primaryColor}66`,
                          backgroundColor: `${job.effectConfig.primaryColor}1a`,
                        }}
                      >
                        {job.effectConfig.shapeType}
                      </span>
                      <div className="flex gap-1">
                        <span
                          className="w-3 h-3 rounded-full border border-white/40"
                          style={{ backgroundColor: job.effectConfig.primaryColor }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-white/40"
                          style={{ backgroundColor: job.effectConfig.secondaryColor }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-white/40"
                          style={{ backgroundColor: job.effectConfig.accentColor }}
                        />
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Live Procedural Effect Preview + Skills + Character Name */}
          <div className="lg:col-span-7 bg-slate-950/70 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      className="font-display text-2xl"
                      style={{ color: selectedJob.effectConfig.primaryColor }}
                    >
                      {selectedJob.name}
                    </h2>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-bold text-slate-300">
                      주스탯 {selectedJob.mainStat}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-bold text-amber-300">
                      궤적 {selectedJob.effectConfig.shapeType}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{selectedJob.description}</p>
                </div>
              </div>

              {/* Live Canvas Preview */}
              <EffectPreviewCanvas job={selectedJob} triggerSlot={previewSlot} triggerTick={previewTick} />

              {/* Skill Preview Trigger Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                {(['Z', 'X', 'C', 'V'] as SkillSlot[]).map((slot) => {
                  const spec = BALANCED_SKILL_SPECS[slot];
                  const flavor = selectedJob.skills[slot];
                  const active = previewSlot === slot;
                  return (
                    <button
                      key={slot}
                      onClick={() => {
                        setPreviewSlot(slot);
                        setPreviewTick((v) => v + 1);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-slate-800 border-amber-400 shadow'
                          : 'bg-slate-900/90 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                          [{slot}]
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {spec.isBuff ? '버프 15초' : `${Math.round(spec.multiplierPerHit * 100)}%×${spec.hits}타`}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white mt-1.5 truncate">{flavor.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{spec.roleLabel}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Confirm Footer */}
            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <label className="text-xs font-bold text-slate-400 shrink-0">캐릭터 닉네임</label>
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={14}
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  placeholder="닉네임 입력"
                />
              </div>
              <button
                onClick={handleConfirm}
                className="px-6 py-2.5 rounded-xl font-game text-base text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 hover:brightness-110 active:scale-95 transition flex items-center gap-2 shadow-lg shadow-amber-500/25 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                {hasChosenJob ? `[${selectedJob.name}]로 자유 전직` : `[${selectedJob.name}] 모험 시작!`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
