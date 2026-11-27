import React, { useEffect, useState } from 'react';
import { X, Cpu, KeyRound, Server, CheckCircle2, Trash2, RefreshCw, ShieldCheck, Folder } from 'lucide-react';
import { AiSettingsResponse, fetchAiSettings, updateAiSettings } from '../services/api';
import { useGameStore } from '../store/useGameStore';

const GEMINI_MODELS = [
  { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen (추천 · 빠르고 균형 잡힌 응답)' },
  { id: 'gemini-4-argon', label: 'gemini-4-argon (고품질 추론/대화)' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (초고속 저비용)' },
];

export const AiSettingsModal: React.FC = () => {
  const { setActiveModal, refreshBackendHealth, pushToast } = useGameStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverData, setServerData] = useState<AiSettingsResponse | null>(null);

  const [providerMode, setProviderMode] = useState<'auto' | 'gemini' | 'ollama' | 'fallback'>('auto');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [clearGeminiKey, setClearGeminiKey] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-4-hydrogen');
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModel, setOllamaModel] = useState('');

  const loadSettings = async () => {
    setLoading(true);
    const data = await fetchAiSettings();
    if (data) {
      setServerData(data);
      setProviderMode(data.provider_mode);
      setGeminiModel(data.gemini_model || 'gemini-4-hydrogen');
      setOllamaUrl(data.ollama_base_url || 'http://127.0.0.1:11434');
      setOllamaModel(data.ollama_model || '');
      setGeminiKeyInput('');
      setClearGeminiKey(false);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const keyPayload = clearGeminiKey ? '' : geminiKeyInput.trim() ? geminiKeyInput.trim() : null;
    const updated = await updateAiSettings({
      provider_mode: providerMode,
      gemini_api_key: keyPayload,
      gemini_model: geminiModel,
      ollama_base_url: ollamaUrl.trim() || 'http://127.0.0.1:11434',
      ollama_model: ollamaModel,
    });
    setSaving(false);

    if (updated) {
      setServerData(updated);
      setGeminiKeyInput('');
      setClearGeminiKey(false);
      await refreshBackendHealth();
      pushToast(`AI NPC 설정 저장 완료! (활성 엔진: ${updated.health.active_provider})`, 'gold');
    } else {
      pushToast('설정 저장에 실패했습니다. 앱 백엔드 연결을 확인해 주세요.', 'danger');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-game text-lg text-white">AI NPC &amp; 앱 환경 설정</h2>
              <p className="text-[11px] text-slate-400">
                API 키가 없어도 로컬 Ollama 자동 연동 또는 스마트 오프라인 AI로 바로 플레이 가능합니다.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">설정을 불러오는 중...</div>
          ) : (
            <>
              {/* Current Active Engine Status */}
              <div className="p-3.5 rounded-xl bg-slate-950/85 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-slate-300">현재 활성 AI 엔진:</span>
                  <span className="font-black text-emerald-300">
                    {serverData?.health.active_provider ?? '스마트 폴백'}
                  </span>
                </div>
                <button
                  onClick={loadSettings}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Ollama 재탐색
                </button>
              </div>

              {/* Provider Mode Selector */}
              <div>
                <label className="text-xs font-black text-slate-300 block mb-2">AI 엔진 우선순위 모드</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'auto', title: '자동 감지 (추천)', desc: 'Gemini 키 → 로컬 Ollama → 스마트 폴백' },
                    { id: 'gemini', title: 'Gemini API 전용', desc: 'Google AI Studio 키로 고품질 대화' },
                    { id: 'ollama', title: '로컬 Ollama 전용', desc: '내 PC 무료 로컬 LLM 사용' },
                    { id: 'fallback', title: '오프라인 스마트 AI', desc: 'API/LLM 없이 초고속 내장 응답' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setProviderMode(opt.id as typeof providerMode)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        providerMode === opt.id
                          ? 'bg-indigo-950/70 border-amber-400 shadow'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{opt.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Gemini API Key Section */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    Gemini API 키 설정 (선택 사항)
                  </span>
                  {serverData?.has_gemini_key && !clearGeminiKey ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                        등록됨 ({serverData.gemini_key_masked})
                      </span>
                      <button
                        onClick={() => setClearGeminiKey(true)}
                        className="p-1 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 cursor-pointer"
                        title="저장된 API 키 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      {clearGeminiKey ? '저장 시 키 삭제 예정' : '미등록'}
                    </span>
                  )}
                </div>

                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => {
                    setGeminiKeyInput(e.target.value);
                    setClearGeminiKey(false);
                  }}
                  placeholder={
                    serverData?.has_gemini_key
                      ? '새 Gemini API 키를 입력하면 덮어씁니다 (비워두면 유지)'
                      : 'AIza... 형식의 본인 Gemini API 키 입력'
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                />

                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-bold text-slate-400 shrink-0">Gemini 모델</label>
                  <select
                    value={geminiModel}
                    onChange={(e) => setGeminiModel(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
                  >
                    {GEMINI_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-[10px] text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  입력한 API 키는 내 PC 로컬 데이터 폴더에만 안전하게 저장되며 외부로 공유되지 않습니다.
                </p>
              </div>

              {/* Local Ollama Section */}
              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                    <Server className="w-4 h-4" />
                    로컬 Ollama 연동 (선택 사항)
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      serverData?.health.ollama_available
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {serverData?.health.ollama_available
                      ? `실행 중 (${serverData.available_ollama_models.length}개 모델 감지)`
                      : '미감지 (Ollama 미실행)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">Ollama 주소</label>
                    <input
                      value={ollamaUrl}
                      onChange={(e) => setOllamaUrl(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 block mb-1">사용할 Ollama 모델</label>
                    <select
                      value={ollamaModel}
                      onChange={(e) => setOllamaModel(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400"
                    >
                      <option value="">자동 선택 (권장)</option>
                      {(serverData?.available_ollama_models ?? []).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Local Save Directory Info */}
              {serverData?.data_dir && (
                <div className="px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 text-[10px] text-slate-400 flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate" title={serverData.data_dir}>
                    세이브 DB / 설정 폴더: {serverData.data_dir}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-end gap-2">
          <button
            onClick={() => setActiveModal(null)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            닫기
          </button>
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="px-5 py-2 rounded-xl font-game text-sm bg-gradient-to-r from-emerald-400 to-sky-400 hover:brightness-110 disabled:opacity-50 text-slate-950 shadow cursor-pointer"
          >
            {saving ? '저장 중...' : '설정 저장 & 적용'}
          </button>
        </div>
      </div>
    </div>
  );
};
