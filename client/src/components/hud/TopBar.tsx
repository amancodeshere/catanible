import React from 'react';
import { MAPS } from '@catanible/shared';
import { Copy, HelpCircle, LogOut, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { BrandMark } from '../icons/BrandMark';

export const TopBar: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const leaveRoom = useGameStore((s) => s.leaveRoom);
  const showToast = useGameStore((s) => s.showToast);

  if (!gameState) return null;

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/room/${gameState.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied invite link for ${gameState.roomCode}!`, 'success');
    } catch {
      showToast(`Room code: ${gameState.roomCode}`, 'info');
    }
  };

  return (
    <header className="game-header">
      <div className="game-header-room flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5">
          <BrandMark />
          <span className="game-brand-name">Catanible</span>
        </div>

        <button
          type="button"
          onClick={handleCopyInvite}
          title={`Copy invite link for ${MAPS[gameState.settings.mapType].name}`}
          className="flex items-center gap-1.5 rounded-lg game-utility px-2 py-1 text-xs font-bold text-slate-200 transition cursor-pointer"
        >
          <span className="text-slate-300 font-semibold truncate">{MAPS[gameState.settings.mapType].name}</span>
          <span className="font-mono tracking-wider text-amber-300">{gameState.roomCode}</span>
          <Copy className="w-3 h-3 text-slate-400" />
        </button>

      </div>

      <div className="game-header-controls flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleMute}
          title={muted ? 'Unmute Sound' : 'Mute Sound'}
          aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
          className="w-8 h-8 flex items-center justify-center rounded-lg game-utility text-slate-300 hover:text-white transition cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('rules')}
          title="Game Rules"
          aria-label="Game Rules"
          className="w-8 h-8 flex items-center justify-center rounded-lg game-utility text-slate-300 hover:text-white transition cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={leaveRoom}
          title="Leave game"
          aria-label="Leave game"
          className="flex items-center gap-1 rounded-lg game-utility px-2.5 h-8 text-xs font-bold text-slate-300 hover:text-rose-200 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </header>
  );
};
