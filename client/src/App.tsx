import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';
import { useGameStore } from './store/gameStore';
import { HomePage } from './pages/HomePage';
import { RoomLobbyPage } from './pages/RoomLobbyPage';
import { GamePage } from './pages/GamePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { RulesModal } from './components/modals/RulesModal';
import { ProfileModal } from './components/modals/ProfileModal';
import { TradeModal } from './components/modals/TradeModal';

export function App() {
  const screen = useGameStore((s) => s.screen);
  const activeModal = useGameStore((s) => s.activeModal);
  const toast = useGameStore((s) => s.toast);
  const connectionStatus = useGameStore((s) => s.connectionStatus);
  const initSocket = useGameStore((s) => s.initSocket);
  const clearToast = useGameStore((s) => s.clearToast);

  useEffect(() => {
    initSocket();
  }, [initSocket]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      clearToast();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 relative">
      {/* Screen Router */}
      {screen === 'home' && <HomePage />}
      {screen === 'room' && <RoomLobbyPage />}
      {screen === 'game' && <GamePage />}
      {screen === 'leaderboard' && <LeaderboardPage />}

      {/* Global Modals */}
      {activeModal === 'rules' && <RulesModal />}
      {activeModal === 'profile' && <ProfileModal />}
      {activeModal === 'trade' && <TradeModal />}

      {/* Disconnected Indicator */}
      {connectionStatus === 'disconnected' && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-rose-950/95 border border-rose-500/60 px-3.5 py-2 text-xs font-extrabold text-rose-100 shadow-xl">
          <WifiOff className="w-4 h-4 text-rose-400" />
          <span>Reconnecting to server...</span>
        </div>
      )}

      {/* Global Toast Notification Banner */}
      {toast && (
        <div
          role="status"
          className={[
            'fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-extrabold shadow-2xl backdrop-blur-md max-w-md',
            toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/70 text-rose-100'
              : toast.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/70 text-emerald-100'
                : 'bg-slate-900/95 border-amber-400/60 text-slate-100',
          ].join(' ')}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Dismiss notification"
            className="ml-1 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
