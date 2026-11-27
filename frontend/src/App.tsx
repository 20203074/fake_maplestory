import React, { useEffect } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { JobSelectScreen } from './components/JobSelectScreen';
import { TopHud } from './components/TopHud';
import { BottomHud } from './components/BottomHud';
import { StatModal } from './components/StatModal';
import { InventoryModal } from './components/InventoryModal';
import { CubeModal } from './components/CubeModal';
import { NpcDialogModal } from './components/NpcDialogModal';
import { QuestTracker } from './components/QuestTracker';
import { AiSettingsModal } from './components/AiSettingsModal';
import { useGameStore } from './store/useGameStore';

export function App() {
  const { hasChosenJob, activeModal, setActiveModal, toasts, refreshBackendHealth } = useGameStore();

  useEffect(() => {
    refreshBackendHealth();
    const timer = setInterval(refreshBackendHealth, 25000);
    return () => clearInterval(timer);
  }, [refreshBackendHealth]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 select-none">
      {/* Live 60FPS 2D Side-Scrolling Game World */}
      <GameCanvas />

      {/* Initial 20-Job Selection Screen */}
      {!hasChosenJob && <JobSelectScreen />}

      {/* Active Gameplay HUD & Overlays */}
      {hasChosenJob && (
        <>
          <TopHud />
          <QuestTracker />
          <BottomHud />
        </>
      )}

      {/* Modals */}
      {activeModal === 'stats' && <StatModal />}
      {activeModal === 'inventory' && <InventoryModal />}
      {activeModal === 'cube' && <CubeModal />}
      {activeModal === 'npc' && <NpcDialogModal />}
      {activeModal === 'ai_settings' && <AiSettingsModal />}
      {activeModal === 'job_select' && (
        <JobSelectScreen isModal onClose={() => setActiveModal(null)} />
      )}

      {/* Toast Notification Stack */}
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 w-full max-w-md px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2 rounded-xl text-xs font-bold shadow-xl backdrop-blur-md border animate-banner-pop ${
              t.tone === 'gold'
                ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                : t.tone === 'epic'
                ? 'bg-purple-950/90 border-fuchsia-400 text-fuchsia-200'
                : t.tone === 'danger'
                ? 'bg-rose-950/90 border-rose-400 text-rose-200'
                : 'bg-slate-900/90 border-sky-400/60 text-sky-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
