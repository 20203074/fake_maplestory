import React from 'react';
import {
  MapPin,
  Save,
  FolderOpen,
  Volume2,
  VolumeX,
  Users,
  Sparkles,
  Magnet,
  Skull,
  Cpu,
  Settings,
} from 'lucide-react';
import { MAPS } from '../data/maps';
import { useGameStore } from '../store/useGameStore';
import { MapId } from '../types/game';

const MAP_LIST: { id: MapId; short: string; color: string }[] = [
  { id: 'town', short: '마을', color: 'text-sky-300 border-sky-500/40 bg-sky-500/10' },
  { id: 'meadow', short: '초원 사냥터', color: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' },
  { id: 'abyss', short: '심연 사냥터', color: 'text-purple-300 border-purple-500/40 bg-purple-500/10' },
  { id: 'boss', short: '보스 던전', color: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
];

export const TopHud: React.FC = () => {
  const {
    currentMap,
    changeMap,
    bossStatus,
    muted,
    toggleMute,
    autoLoot,
    toggleAutoLoot,
    setActiveModal,
    saveToServer,
    loadFromServer,
    llmStatus,
    openNpcDialog,
  } = useGameStore();

  const mapDef = MAPS[currentMap];

  return (
    <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Left: Map Info & Quick Travel */}
        <div className="pointer-events-auto bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3.5 py-2 shadow-xl flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-game text-sm text-white">{mapDef.name}</span>
            <span className="text-[11px] text-slate-400 hidden sm:inline">· {mapDef.subtitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {MAP_LIST.map((m) => {
              const active = currentMap === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => changeMap(m.id)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow'
                      : `${m.color} hover:brightness-125`
                  }`}
                >
                  {m.short}
                </button>
              );
            })}
            {currentMap === 'town' && (
              <>
                <span className="text-slate-600 mx-0.5">|</span>
                <button
                  onClick={() => openNpcDialog('blacksmith_vulcan')}
                  className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-orange-500/20 text-orange-300 border border-orange-400/40 hover:bg-orange-500/30 cursor-pointer"
                >
                  대장장이(AI)
                </button>
                <button
                  onClick={() => openNpcDialog('guildmaster_aria')}
                  className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 hover:bg-cyan-500/30 cursor-pointer"
                >
                  길드마스터(AI)
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Controls, Save/Load, LLM Badge, Job Switch */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-2.5 py-2 shadow-xl">
          <button
            onClick={() => setActiveModal('ai_settings')}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-[11px] transition cursor-pointer"
            title="클릭하여 Gemini API 키 또는 로컬 Ollama AI 설정 변경"
          >
            <Cpu className={`w-3.5 h-3.5 ${llmStatus ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span className="text-slate-200 font-semibold">
              AI: {llmStatus ? llmStatus.active_provider : '대기'}
            </span>
            <Settings className="w-3 h-3 text-amber-300" />
          </button>

          <button
            onClick={() => setActiveModal('job_select')}
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-400/40 flex items-center gap-1 transition cursor-pointer"
            title="20개 직업 자유 전직"
          >
            <Users className="w-3.5 h-3.5" />
            20직업 전직
          </button>

          <button
            onClick={saveToServer}
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600/25 hover:bg-emerald-600/45 text-emerald-200 border border-emerald-400/40 flex items-center gap-1 transition cursor-pointer"
            title="SQLite DB에 세이브"
          >
            <Save className="w-3.5 h-3.5" />
            저장
          </button>

          <button
            onClick={() => loadFromServer()}
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-600/25 hover:bg-sky-600/45 text-sky-200 border border-sky-400/40 flex items-center gap-1 transition cursor-pointer"
            title="SQLite DB에서 로드"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            불러오기
          </button>

          <button
            onClick={toggleAutoLoot}
            className={`px-2 py-1 rounded-lg text-xs font-bold border flex items-center gap-1 transition cursor-pointer ${
              autoLoot
                ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
            title="자동 자석 루팅 토글"
          >
            <Magnet className="w-3.5 h-3.5" />
            {autoLoot ? '자석ON' : '자석OFF'}
          </button>

          <button
            onClick={toggleMute}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            title="사운드 음소거"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Giant Boss HP Bar */}
      {bossStatus && (
        <div className="mx-auto w-full max-w-xl bg-slate-950/90 border border-rose-500/70 rounded-xl px-4 py-2 shadow-2xl shadow-rose-950/60">
          <div className="flex items-center justify-between text-xs font-black mb-1">
            <span className="flex items-center gap-1.5 text-rose-300">
              <Skull className="w-4 h-4 text-rose-400" />
              {bossStatus.name}
            </span>
            <span className="text-amber-300">
              {Math.round(bossStatus.hp).toLocaleString()} / {bossStatus.maxHp.toLocaleString()} (
              {Math.ceil((bossStatus.hp / bossStatus.maxHp) * 100)}%)
            </span>
          </div>
          <div className="h-3.5 w-full bg-slate-900 rounded-full overflow-hidden border border-rose-900">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-400 transition-all duration-150"
              style={{ width: `${Math.max(0, (bossStatus.hp / bossStatus.maxHp) * 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
