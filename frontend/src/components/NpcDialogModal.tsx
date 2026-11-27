import React, { useState } from 'react';
import { X, Send, Sparkles, ScrollText, Box, Coins, CheckCircle2, Loader2, Bot } from 'lucide-react';
import { getJobById } from '../data/jobs';
import { GRADE_META } from '../data/items';
import { useGameStore } from '../store/useGameStore';

const NPC_PROFILES = {
  blacksmith_vulcan: {
    name: '대장장이 볼칸',
    role: '전설의 큐브 대장장이 · AI NPC',
    accent: '#f97316',
    quickPrompts: [
      { label: '내 장비 잠재능력 평가해줘!', text: '지금 제가 끼고 있는 장비 등급이랑 잠재능력 옵션 어떤가요? 솔직하게 평가해 주세요!', quest: false },
      { label: '맞춤 장비/큐브 퀘스트 주세요!', text: '제 현재 직업과 스펙에 딱 맞는 동적 퀘스트를 발급해 주세요! 보상 큐브도 기대할게요!', quest: true },
      { label: '레전드리 가는 꿀팁?', text: '혜자 블랙 큐브로 레전드리 유효 3줄 띄우는 비법이 있나요?', quest: false },
    ],
  },
  guildmaster_aria: {
    name: '길드마스터 아리아',
    role: '모험가 길드 전략 총괄 · AI NPC',
    accent: '#38bdf8',
    quickPrompts: [
      { label: '내 직업 맞춤 사냥터 추천', text: '제 현재 직업과 레벨, 전투력으로 어디서 사냥하고 보스는 언제 도전하면 좋을까요?', quest: false },
      { label: '동적 토벌 퀘스트 의뢰 받기!', text: '제 레벨과 장비 스펙에 맞는 맞춤 토벌 퀘스트를 생성해 주세요!', quest: true },
      { label: '크림슨 발록 공략법', text: '보스 던전의 크림슨 발록 패턴과 공략 팁을 알려주세요.', quest: false },
    ],
  },
};

export const NpcDialogModal: React.FC = () => {
  const {
    activeNpcId,
    npcHistories,
    npcLoading,
    offeredQuest,
    jobId,
    level,
    equipped,
    chatWithNpc,
    acceptOfferedQuest,
    setActiveModal,
    openNpcDialog,
  } = useGameStore();

  const [input, setInput] = useState('');

  if (!activeNpcId) return null;
  const profile = NPC_PROFILES[activeNpcId];
  const history = npcHistories[activeNpcId];
  const job = getJobById(jobId);
  const wpn = equipped.weapon;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || npcLoading) return;
    setInput('');
    chatWithNpc(trimmed, trimmed.includes('퀘스트') || trimmed.includes('의뢰') || trimmed.includes('토벌'));
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header with NPC Switcher */}
        <div className="px-5 py-3.5 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center border-2 text-white font-black"
              style={{ borderColor: profile.accent, backgroundColor: `${profile.accent}33` }}
            >
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-game text-lg text-white">{profile.name}</h2>
              <p className="text-[11px] text-slate-400">{profile.role}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveModal('ai_settings')}
              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/40 cursor-pointer"
            >
              AI 키/Ollama 설정
            </button>
            <button
              onClick={() =>
                openNpcDialog(activeNpcId === 'blacksmith_vulcan' ? 'guildmaster_aria' : 'blacksmith_vulcan')
              }
              className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 cursor-pointer"
            >
              {activeNpcId === 'blacksmith_vulcan' ? '길드마스터 아리아와 대화 →' : '← 대장장이 볼칸과 대화'}
            </button>
            <button
              onClick={() => setActiveModal(null)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Context Awareness Pill */}
        <div className="px-5 py-2 bg-indigo-950/40 border-b border-slate-800 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          <span className="font-bold text-indigo-300 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> AI 실시간 컨텍스트 연동:
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-200 font-bold">
            Lv.{level} {job.name}
          </span>
          {wpn && (
            <span
              className="px-2 py-0.5 rounded font-bold"
              style={{ backgroundColor: GRADE_META[wpn.grade].bg, color: GRADE_META[wpn.grade].color }}
            >
              [{GRADE_META[wpn.grade].label}] {wpn.name} · {wpn.potentials[0]?.label}
            </span>
          )}
        </div>

        {/* Chat Log */}
        <div className="flex-1 p-5 overflow-y-auto flex flex-col gap-3 min-h-[240px]">
          {history.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-sm'
                    : 'bg-slate-800/95 text-slate-100 border border-slate-700 rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
              {msg.provider && (
                <span className="text-[10px] text-slate-500 mt-1 px-1">
                  응답 엔진: {msg.provider}
                </span>
              )}
            </div>
          ))}

          {npcLoading && (
            <div className="flex items-center gap-2 text-xs text-amber-300 px-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{profile.name}이(가) 당신의 직업과 잠재능력 장비를 살펴보며 응답을 생성 중입니다...</span>
            </div>
          )}

          {/* Structured Dynamic Quest Offer Card */}
          {offeredQuest && (
            <div className="mt-2 p-4 rounded-2xl bg-gradient-to-br from-amber-950/50 via-slate-900 to-purple-950/50 border-2 border-amber-400/75 shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                    <ScrollText className="w-4 h-4" />
                    <span>AI 동적 맞춤형 퀘스트 발급! ({offeredQuest.questType.toUpperCase()})</span>
                  </div>
                  <h3 className="font-game text-base text-white mt-1">{offeredQuest.title}</h3>
                  <p className="text-xs text-slate-300 mt-1">{offeredQuest.description}</p>
                  {offeredQuest.flavorQuote && (
                    <p className="text-[11px] italic text-amber-200/80 mt-1.5">
                      "{offeredQuest.flavorQuote}"
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-1 rounded bg-slate-950 text-sky-300 font-bold">
                    목표: {offeredQuest.targetName} × {offeredQuest.targetCount}
                  </span>
                  <span className="px-2 py-1 rounded bg-purple-950/80 text-fuchsia-300 font-black flex items-center gap-1">
                    <Box className="w-3.5 h-3.5" />
                    혜자 큐브 +{offeredQuest.rewardCubes}
                  </span>
                  <span className="px-2 py-1 rounded bg-amber-950/80 text-amber-300 font-black flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    +{offeredQuest.rewardGold.toLocaleString()} G
                  </span>
                </div>
                <button
                  onClick={acceptOfferedQuest}
                  className="px-4 py-2 rounded-xl font-game text-sm bg-gradient-to-r from-amber-400 to-orange-400 hover:brightness-110 text-slate-950 flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  퀘스트 수락!
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Quick Prompts + Free Input */}
        <div className="p-4 bg-slate-950/90 border-t border-slate-800 flex flex-col gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {profile.quickPrompts.map((qp) => (
              <button
                key={qp.label}
                disabled={npcLoading}
                onClick={() => chatWithNpc(qp.text, qp.quest)}
                className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer disabled:opacity-50"
              >
                {qp.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`${profile.name}에게 자유롭게 질문하거나 퀘스트를 요청하세요...`}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={npcLoading || !input.trim()}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              전송
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
