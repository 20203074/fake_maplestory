import React from 'react';
import { ScrollText, Gift, Box, Coins } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export const QuestTracker: React.FC = () => {
  const { quests, claimQuestReward, openNpcDialog } = useGameStore();
  const visible = quests.filter((q) => q.status === 'active' || q.status === 'completed');

  return (
    <div className="pointer-events-auto fixed right-3 top-24 z-20 w-64 flex flex-col gap-2">
      <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-3 shadow-xl">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
            <ScrollText className="w-3.5 h-3.5" />
            AI 동적 퀘스트 ({visible.length})
          </span>
          <button
            onClick={() => openNpcDialog('guildmaster_aria')}
            className="text-[10px] font-bold text-sky-300 hover:underline cursor-pointer"
          >
            +새 의뢰
          </button>
        </div>

        {visible.length === 0 ? (
          <p className="text-[11px] text-slate-400 leading-snug">
            마을의 <span className="text-orange-300 font-bold">대장장이 볼칸</span> 또는{' '}
            <span className="text-sky-300 font-bold">길드마스터 아리아</span>에게 말을 걸어 내 직업/장비 맞춤 큐브 퀘스트를 받아보세요!
          </p>
        ) : (
          <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto">
            {visible.map((q) => {
              const pct = Math.min(100, Math.round((q.currentCount / Math.max(1, q.targetCount)) * 100));
              const done = q.status === 'completed';
              return (
                <div
                  key={q.id}
                  className={`p-2.5 rounded-lg border ${
                    done
                      ? 'bg-amber-500/15 border-amber-400/70'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold text-white leading-tight">{q.title}</div>
                  <div className="text-[11px] text-slate-300 mt-1 flex items-center justify-between">
                    <span>{q.targetName}</span>
                    <span className={done ? 'text-emerald-300 font-black' : 'text-amber-300 font-bold'}>
                      {q.currentCount} / {q.targetCount}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden mt-1">
                    <div
                      className={`h-full transition-all ${done ? 'bg-emerald-400' : 'bg-sky-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="flex items-center gap-1 text-fuchsia-300 font-bold">
                      <Box className="w-3 h-3" />+{q.rewardCubes} 큐브
                    </span>
                    <span className="flex items-center gap-1 text-amber-300 font-bold">
                      <Coins className="w-3 h-3" />+{q.rewardGold.toLocaleString()}G
                    </span>
                  </div>

                  {done && (
                    <button
                      onClick={() => claimQuestReward(q.id)}
                      className="mt-2 w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1 animate-pulse cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      보상 즉시 수령!
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
