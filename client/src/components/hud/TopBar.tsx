import React, { useEffect, useState } from 'react';
import {
  PLAYER_COLOR_HEX,
  RESOURCE_META,
  RESOURCES,
  type ClientGameState,
} from '@catanible/shared';
import { Copy, HelpCircle, LogOut, Volume2, VolumeX, Clock } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ResourceIcon } from '../icons/ResourceIcons';

function getPhasePrompt(gameState: ClientGameState, myPlayerId: string | null): {
  text: string;
  highlight: 'myTurn' | 'action' | 'waiting' | 'gameover';
} {
  const { phase, activePlayerId, players, roadBuildingRemaining } = gameState;
  const isMyTurn = activePlayerId === myPlayerId;
  const activePlayer = players.find((p) => p.id === activePlayerId);
  const me = players.find((p) => p.id === myPlayerId);

  if (phase === 'GAME_OVER') {
    const winner = players.find((p) => p.id === gameState.winnerId);
    return {
      text: winner ? `${winner.name} Wins!` : 'Game Over!',
      highlight: 'gameover',
    };
  }

  if (phase === 'DISCARD') {
    if (me && me.mustDiscardCount > 0 && !me.hasDiscarded) {
      return {
        text: `Discard ${me.mustDiscardCount} Card${me.mustDiscardCount === 1 ? '' : 's'}`,
        highlight: 'action',
      };
    }
    const waitingCount = players.filter((p) => p.mustDiscardCount > 0 && !p.hasDiscarded).length;
    return {
      text: `Waiting for ${waitingCount} player${waitingCount === 1 ? '' : 's'} to discard...`,
      highlight: 'waiting',
    };
  }

  if (!isMyTurn) {
    return {
      text: `Waiting for ${activePlayer?.name ?? 'player'}...`,
      highlight: 'waiting',
    };
  }

  switch (phase) {
    case 'SETUP_SETTLEMENT_1':
      return { text: 'Place 1st Settlement', highlight: 'myTurn' };
    case 'SETUP_ROAD_1':
      return { text: 'Place 1st Road', highlight: 'myTurn' };
    case 'SETUP_SETTLEMENT_2':
      return { text: 'Place 2nd Settlement', highlight: 'myTurn' };
    case 'SETUP_ROAD_2':
      return { text: 'Place 2nd Road', highlight: 'myTurn' };
    case 'PRE_ROLL':
      return { text: 'Your Turn — Roll Dice', highlight: 'myTurn' };
    case 'MOVE_ROBBER':
      return { text: 'Move the Robber', highlight: 'action' };
    case 'STEAL':
      return { text: 'Choose a Player to Rob', highlight: 'action' };
    case 'MAIN':
      return { text: 'Your Turn — Build, Trade or End Turn', highlight: 'myTurn' };
    case 'ROAD_BUILDING':
      return {
        text: `Road Building — Place ${roadBuildingRemaining} Road${roadBuildingRemaining === 1 ? '' : 's'}`,
        highlight: 'action',
      };
    case 'YEAR_OF_PLENTY':
      return { text: 'Year of Plenty — Pick 2 Resources', highlight: 'action' };
    case 'MONOPOLY':
      return { text: 'Monopoly — Pick a Resource', highlight: 'action' };
    default:
      return { text: 'Your Turn', highlight: 'myTurn' };
  }
}

export const TopBar: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const leaveRoom = useGameStore((s) => s.leaveRoom);
  const showToast = useGameStore((s) => s.showToast);

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    const deadline = gameState?.turnDeadline ?? null;
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }

    const update = () => {
      const diff = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(diff);
    };

    update();
    const interval = window.setInterval(update, 500);
    return () => window.clearInterval(interval);
  }, [gameState?.turnDeadline]);

  if (!gameState) return null;

  const activePlayer = gameState.players.find((p) => p.id === gameState.activePlayerId);
  const activeColor = activePlayer ? PLAYER_COLOR_HEX[activePlayer.color].fill : '#fbbf24';
  const prompt = getPhasePrompt(gameState, myPlayerId);
  const hideBank = gameState.settings.hideBankCards;

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/?room=${gameState.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied invite link for ${gameState.roomCode}!`, 'success');
    } catch {
      showToast(`Room code: ${gameState.roomCode}`, 'info');
    }
  };

  const promptStyles =
    prompt.highlight === 'action'
      ? 'bg-rose-500/20 border-rose-400/50 text-rose-100'
      : prompt.highlight === 'myTurn'
        ? 'bg-amber-500/20 border-amber-400/55 text-amber-100'
        : prompt.highlight === 'gameover'
          ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
          : 'bg-slate-800/90 border-slate-700 text-slate-200';

  return (
    <header className="h-12 shrink-0 bg-slate-950/95 border-b border-slate-800 px-3 flex items-center justify-between gap-2 select-none z-20">
      {/* Left: Crest + Room Code */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-1.5">
          <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <polygon
              points="16,2 28,9 28,23 16,30 4,23 4,9"
              fill="#f59e0b"
              stroke="#fef3c7"
              strokeWidth="2"
            />
            <path d="M10 19l6-8 6 8H10Z" fill="#78350f" />
            <circle cx="16" cy="11" r="2.2" fill="#fef3c7" />
          </svg>
          <span className="font-black text-base tracking-tight text-white hidden sm:inline">
            Catanible
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyInvite}
          title="Click to copy invite link"
          className="flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2 py-1 text-xs font-bold text-slate-200 transition cursor-pointer"
        >
          <span className="text-slate-400 font-semibold hidden md:inline">Room</span>
          <span className="font-mono tracking-wider text-amber-300">{gameState.roomCode}</span>
          <Copy className="w-3 h-3 text-slate-400" />
        </button>

        {/* Bank Cards Bar */}
        <div
          className="hidden lg:flex items-center gap-1.5 rounded-lg bg-slate-900/90 border border-slate-800 px-2 py-1"
          title={hideBank ? 'Bank card counts hidden' : 'Remaining Bank & Dev Cards'}
        >
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mr-0.5">
            Bank
          </span>
          {RESOURCES.map((res) => (
            <div
              key={res}
              className="flex items-center gap-1 px-1 rounded bg-slate-800/70"
              title={`${RESOURCE_META[res].label}: ${hideBank ? 'Hidden' : gameState.bank[res]}`}
            >
              <ResourceIcon type={res} size={14} />
              <span className="text-[11px] font-extrabold text-slate-200 tabular-nums">
                {hideBank ? '?' : gameState.bank[res]}
              </span>
            </div>
          ))}
          <div
            className="flex items-center gap-1 pl-1.5 ml-0.5 border-l border-slate-700"
            title={`Development Deck: ${hideBank ? 'Hidden' : gameState.devDeckCount}`}
          >
            <span className="text-[10px] font-black px-1 py-0.5 rounded bg-indigo-500/25 text-indigo-300 border border-indigo-400/30">
              DEV
            </span>
            <span className="text-[11px] font-extrabold text-slate-200 tabular-nums">
              {hideBank ? '?' : gameState.devDeckCount}
            </span>
          </div>
        </div>
      </div>

      {/* Center: Prominent Phase Prompt Pill */}
      <div
        className={`flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs sm:text-sm font-extrabold shadow-sm truncate max-w-[340px] sm:max-w-md ${promptStyles}`}
      >
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/40"
          style={{ backgroundColor: activeColor }}
        />
        <span className="truncate">{prompt.text}</span>
      </div>

      {/* Right: Turn Timer + Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Turn Timer */}
        <div
          className={[
            'flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-extrabold tabular-nums',
            secondsLeft !== null && secondsLeft <= 10
              ? 'bg-red-500/20 border-red-400/50 text-red-300 animate-pulse'
              : 'bg-slate-900 border-slate-800 text-slate-300',
          ].join(' ')}
          title="Turn Timer"
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{secondsLeft !== null ? `${secondsLeft}s` : '∞'}</span>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          title={muted ? 'Unmute Sound' : 'Mute Sound'}
          aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('rules')}
          title="Game Rules"
          aria-label="Game Rules"
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={leaveRoom}
          title="Leave Game"
          className="flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-rose-950/70 border border-slate-800 hover:border-rose-700/60 px-2.5 h-8 text-xs font-bold text-slate-300 hover:text-rose-200 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </header>
  );
};
