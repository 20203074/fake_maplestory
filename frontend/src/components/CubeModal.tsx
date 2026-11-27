import React, { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Box, Check, RotateCcw, Coins, Crown, Flame } from 'lucide-react';
import {
  CUBE_PITY_THRESHOLD,
  CUBE_TIER_UP_CHANCE,
  GRADE_META,
  SLOT_LABELS,
} from '../data/items';
import { useGameStore } from '../store/useGameStore';
import { EquipItem, PotentialGrade, PotentialLine } from '../types/game';

/**
 * 도파민 폭발 황금빛 파티클 캔버스 (등급 상승 또는 2줄 이상 이탈 옵션 등장 시 폭발!)
 */
const CubeCelebrationCanvas: React.FC<{ burstKey: number; color: string }> = ({ burstKey, color }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (burstKey === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    interface BurstParticle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      alpha: number;
      rot: number;
      vRot: number;
      life: number;
      maxLife: number;
    }

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const palette = [color, '#fef08a', '#fbbf24', '#ffffff', '#f59e0b'];

    const particles: BurstParticle[] = Array.from({ length: 130 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / 130 + (Math.random() - 0.5) * 0.25;
      const spd = 180 + Math.random() * 580;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        size: 5 + Math.random() * 8,
        color: palette[i % palette.length],
        alpha: 1,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.85,
      };
    });

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let alive = 0;
      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        alive++;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
        p.vx *= 0.98;
        p.rot += p.vRot * dt;
        p.alpha = 1 - p.life / p.maxLife;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        // 4-point golden star
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? p.size * 1.4 : p.size * 0.45;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (alive > 0) {
        raf = requestAnimationFrame(loop);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [burstKey, color]);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-50" />;
};

const PotentialBox: React.FC<{
  title: string;
  grade: PotentialGrade;
  lines: PotentialLine[];
  highlight?: boolean;
  badgeText?: string;
}> = ({ title, grade, lines, highlight = false, badgeText }) => {
  const gm = GRADE_META[grade];
  return (
    <div
      className={`relative rounded-2xl p-4 border-2 transition-all overflow-hidden ${
        highlight ? 'bg-slate-900/95 scale-[1.01]' : 'bg-slate-950/85'
      }`}
      style={{
        borderColor: gm.border,
        boxShadow: highlight ? gm.glow : 'none',
      }}
    >
      {highlight && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />
        </div>
      )}

      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-black tracking-wider uppercase text-slate-400">{title}</span>
        <div className="flex items-center gap-1.5">
          {badgeText && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 animate-pulse">
              {badgeText}
            </span>
          )}
          <span
            className="px-2.5 py-0.5 rounded-full text-xs font-black border"
            style={{ backgroundColor: gm.bg, color: gm.color, borderColor: gm.border }}
          >
            {gm.eng} ({gm.label})
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {lines.map((line, i) => (
          <div
            key={i}
            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between ${
              line.isPrime
                ? 'bg-amber-500/15 border-amber-400/60 text-amber-200'
                : 'bg-slate-900/70 border-slate-800 text-slate-200'
            }`}
          >
            <span className="text-sm font-bold flex items-center gap-1.5">
              {line.isPrime && <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />}
              {line.label}
            </span>
            {line.isPrime && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-400/25 text-amber-300 shrink-0">
                핵심 유효!
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CubeModal: React.FC = () => {
  const {
    equipped,
    inventory,
    cubes,
    gold,
    selectedCubeItemUid,
    cubePreview,
    openCubeForItem,
    rollCube,
    resolveCubeChoice,
    buyCubesWithGold,
    setActiveModal,
  } = useGameStore();

  const [burstKey, setBurstKey] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [burstColor, setBurstColor] = useState('#fbbf24');

  const allItems: { item: EquipItem; isEquipped: boolean }[] = [
    ...(Object.values(equipped)
      .filter(Boolean)
      .map((item) => ({ item: item as EquipItem, isEquipped: true }))),
    ...inventory.map((item) => ({ item, isEquipped: false })),
  ];

  const selectedItem =
    allItems.find((e) => e.item.uid === selectedCubeItemUid)?.item ?? allItems[0]?.item ?? null;

  // Trigger dopamine celebration VFX whenever a Jackpot roll (Tier Up or 2+ Prime Lines) appears!
  useEffect(() => {
    if (!cubePreview || !cubePreview.isJackpot) return;
    const gm = GRADE_META[cubePreview.afterGrade];
    setBurstColor(cubePreview.tieredUp ? gm.color : '#fbbf24');
    setBurstKey((k) => k + 1);
    setFlashKey((k) => k + 1);

    if (cubePreview.tieredUp) {
      setBannerText(
        cubePreview.wasPityGuaranteed
          ? `★ 천장 100% 확정 승급!! ${gm.eng} (${gm.label}) 달성!! ★`
          : `★ 대박 등급 상승!! ${gm.eng} (${gm.label}) 등업!! ★`
      );
    } else if (cubePreview.primeCount >= 3) {
      setBannerText(`✦ 전설의 3줄 올유효 (이탈 종결 옵션) 등장!! ✦`);
    } else {
      setBannerText(`✦ 초특급 유효 옵션 ${cubePreview.primeCount}줄 (이탈 옵션) 등장!! ✦`);
    }
  }, [cubePreview]);

  const handleClose = () => {
    if (cubePreview) {
      resolveCubeChoice('before');
    }
    setActiveModal(null);
  };

  const isMaxGrade = selectedItem?.grade === 'legendary';
  const pityVal = selectedItem?.pityCount ?? 0;
  const isPityReady = !isMaxGrade && pityVal >= CUBE_PITY_THRESHOLD;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/82 backdrop-blur-md flex items-center justify-center p-4">
      {/* Golden Screen Flash on Tier Up / Jackpot */}
      {flashKey > 0 && cubePreview?.isJackpot && (
        <div
          key={flashKey}
          className="pointer-events-none fixed inset-0 z-50 animate-cube-flash"
          style={{
            background: `radial-gradient(circle, ${burstColor}cc 0%, rgba(251,191,36,0.45) 50%, transparent 100%)`,
          }}
        />
      )}

      {/* Golden Particle Burst Canvas */}
      <CubeCelebrationCanvas burstKey={burstKey} color={burstColor} />

      <div className="relative w-full max-w-5xl bg-slate-900 border-2 border-purple-500/70 rounded-2xl shadow-2xl shadow-purple-950/70 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-purple-950 via-slate-900 to-fuchsia-950 border-b border-purple-500/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-amber-400 flex items-center justify-center shadow-lg">
              <Box className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <h2 className="font-display text-xl text-white flex items-center gap-2">
                혜자 블랙 큐브 (잠재능력 재설정)
                <span className="px-2 py-0.5 rounded-full text-[11px] font-sans font-black bg-emerald-400/20 text-emerald-300 border border-emerald-400/50">
                  등업 20% · 5회 천장 100%
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Before(기존) vs After(새 옵션)을 직접 보고 선택하세요! 유효 옵션(공격력%·주스탯%·보공%·크뎀) 초고확률 적용
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-purple-500/50 flex items-center gap-2 text-sm font-black">
              <Box className="w-4 h-4 text-fuchsia-400" />
              <span className="text-amber-300">{cubes} 개</span>
            </div>
            <button
              onClick={() => buyCubesWithGold(5)}
              className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/60 text-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="2,500 골드로 혜자 큐브 5개 즉시 구매"
            >
              <Coins className="w-3.5 h-3.5" />
              큐브 +5 (2,500G)
            </button>
            <button
              onClick={handleClose}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Celebration Banner */}
        {cubePreview?.isJackpot && bannerText && (
          <div
            key={burstKey}
            className="mx-6 mt-4 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-slate-950 font-display text-lg text-center shadow-xl shadow-amber-500/30 animate-banner-pop flex items-center justify-center gap-2"
          >
            <Crown className="w-5 h-5" />
            <span>{bannerText}</span>
            <Crown className="w-5 h-5" />
          </div>
        )}

        {/* Body */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto">
          {/* Left: Select Gear */}
          <div className="lg:col-span-4 flex flex-col gap-2">
            <div className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">
              큐브 대상 장비 선택
            </div>
            <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto pr-1">
              {allItems.map(({ item, isEquipped }) => {
                const gm = GRADE_META[item.grade];
                const isSel = selectedItem?.uid === item.uid;
                return (
                  <button
                    key={item.uid}
                    disabled={!!cubePreview}
                    onClick={() => openCubeForItem(item.uid)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 ${
                      isSel ? 'bg-slate-800 border-white shadow-lg' : 'bg-slate-950/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{item.name}</span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0"
                        style={{ backgroundColor: gm.bg, color: gm.color }}
                      >
                        {gm.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                      <span>
                        {SLOT_LABELS[item.slot]} {isEquipped ? '(장착중)' : '(인벤토리)'}
                      </span>
                      {item.grade !== 'legendary' && (
                        <span className="text-amber-300 font-bold">
                          천장 {item.pityCount}/{CUBE_PITY_THRESHOLD}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Pity Gauge + Before vs After Black Cube Comparison */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {selectedItem && (
              <>
                {/* Pity Gauge UI */}
                <div className="p-4 rounded-xl bg-slate-950/85 border border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <Flame className={`w-4 h-4 ${isPityReady ? 'text-amber-400 animate-bounce' : 'text-fuchsia-400'}`} />
                      <span className="text-sm font-bold text-white">
                        {selectedItem.name} — 천장 승급 게이지
                      </span>
                    </div>
                    {isMaxGrade ? (
                      <span className="text-xs font-black text-emerald-400">
                        ★ 최고 등급 LEGENDARY 도달! (종결 3줄 도전 중)
                      </span>
                    ) : isPityReady ? (
                      <span className="text-xs font-black text-amber-300 animate-pulse">
                        ★ 천장 MAX! 다음 1회 큐브 100% 확정 등급 상승!! ★
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-slate-300">
                        기본 등업 확률 <span className="text-emerald-300">{Math.round(CUBE_TIER_UP_CHANCE * 100)}%</span> · 연속 미승급{' '}
                        <span className="text-amber-300 font-black">
                          {pityVal} / {CUBE_PITY_THRESHOLD}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* 5-segment Pity Bar */}
                  <div className="grid grid-cols-5 gap-2">
                    {Array.from({ length: CUBE_PITY_THRESHOLD }, (_, idx) => {
                      const filled = isMaxGrade || idx < pityVal;
                      return (
                        <div
                          key={idx}
                          className={`h-3 rounded-full transition-all duration-300 ${
                            isMaxGrade
                              ? 'bg-gradient-to-r from-emerald-500 to-green-300 shadow-[0_0_10px_#22c55e]'
                              : filled
                              ? isPityReady
                                ? 'bg-gradient-to-r from-amber-400 to-yellow-200 shadow-[0_0_12px_#fbbf24] animate-pulse'
                                : 'bg-gradient-to-r from-fuchsia-500 to-amber-400'
                              : 'bg-slate-800 border border-slate-700'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Before vs After Comparison Area */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <PotentialBox
                    title="BEFORE (기존 잠재능력)"
                    grade={cubePreview ? cubePreview.beforeGrade : selectedItem.grade}
                    lines={cubePreview ? cubePreview.beforePotentials : selectedItem.potentials}
                  />

                  {cubePreview ? (
                    <PotentialBox
                      title="AFTER (새 잠재능력)"
                      grade={cubePreview.afterGrade}
                      lines={cubePreview.afterPotentials}
                      highlight={true}
                      badgeText={
                        cubePreview.tieredUp
                          ? 'TIER UP!'
                          : cubePreview.primeCount >= 2
                          ? `이탈 ${cubePreview.primeCount}줄!`
                          : undefined
                      }
                    />
                  ) : (
                    <div className="rounded-2xl p-6 border-2 border-dashed border-slate-700 bg-slate-950/40 flex flex-col items-center justify-center text-center gap-2 min-h-[210px]">
                      <Box className="w-10 h-10 text-purple-400 animate-float-slow" />
                      <div className="font-game text-base text-slate-200">
                        아래 버튼으로 혜자 블랙 큐브를 돌리세요!
                      </div>
                      <p className="text-xs text-slate-400">
                        기존 옵션을 잃을 걱정 없이 새 결과를 비교 후 선택할 수 있습니다.
                      </p>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  {cubePreview ? (
                    <>
                      <button
                        onClick={() => resolveCubeChoice('before')}
                        className="flex-1 min-w-[180px] py-3 px-5 rounded-xl font-game text-base bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 flex items-center justify-center gap-2 transition cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Before (기존 옵션 유지)
                      </button>
                      <button
                        onClick={() => resolveCubeChoice('after')}
                        className="flex-1 min-w-[180px] py-3 px-5 rounded-xl font-game text-base bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 hover:brightness-110 text-slate-950 flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                      >
                        <Check className="w-5 h-5" />
                        After (새 옵션 적용!)
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={rollCube}
                      disabled={cubes <= 0}
                      className={`w-full py-3.5 px-6 rounded-xl font-display text-lg tracking-wide flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer disabled:opacity-45 ${
                        isPityReady
                          ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-slate-950 shadow-xl shadow-amber-500/35'
                          : 'bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-400 text-white shadow-xl shadow-fuchsia-600/30 hover:brightness-110'
                      }`}
                    >
                      <Sparkles className="w-5 h-5" />
                      {isPityReady
                        ? '★ 100% 천장 확정 승급 큐브 사용하기! (1개 소모) ★'
                        : `혜자 블랙 큐브 돌리기! (보유 ${cubes}개 · 보유 골드 ${gold.toLocaleString()}G)`}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
