import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { DiceFace } from '../icons/ResourceIcons';

export const DiceDisplay: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const rollDice = useGameStore((s) => s.rollDice);

  const [isTumbling, setIsTumbling] = useState(false);
  const prevDiceKeyRef = useRef<string | null>(null);

  const lastDice = gameState?.lastDice ?? null;
  const turnNumber = gameState?.turnNumber ?? 0;

  useEffect(() => {
    if (!lastDice) return;
    const key = `${turnNumber}:${lastDice[0]}-${lastDice[1]}`;
    if (prevDiceKeyRef.current !== null && prevDiceKeyRef.current !== key) {
      setIsTumbling(true);
      const timer = window.setTimeout(() => setIsTumbling(false), 540);
      prevDiceKeyRef.current = key;
      return () => window.clearTimeout(timer);
    }
    prevDiceKeyRef.current = key;
  }, [lastDice, turnNumber]);

  if (!gameState) return null;

  const isMyTurn = gameState.activePlayerId === myPlayerId;
  const canRoll = isMyTurn && gameState.phase === 'PRE_ROLL' && gameState.legalActions.canRoll;

  const d1 = lastDice ? lastDice[0] : 1;
  const d2 = lastDice ? lastDice[1] : 6;
  const total = lastDice ? d1 + d2 : null;
  const isSeven = total === 7;

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <button
        type="button"
        onClick={() => {
          if (canRoll) rollDice();
        }}
        disabled={!canRoll}
        title={canRoll ? 'Click to Roll Dice (Space)' : lastDice ? `Last roll: ${total}` : 'Waiting for first roll'}
        className={[
          'group relative flex items-center gap-2 rounded-2xl px-3 py-2 border backdrop-blur-md shadow-xl transition-all duration-150',
          canRoll
            ? 'bg-amber-500/95 hover:bg-amber-400 border-amber-300 cursor-pointer animate-pulse-ring hover:scale-105 active:scale-95'
            : 'bg-slate-900/80 border-white/15 cursor-default',
        ].join(' ')}
      >
        <div className={`flex items-center gap-1.5 ${isTumbling ? 'animate-dice-tumble' : ''}`}>
          <DiceFace value={d1} size={38} />
          <DiceFace value={d2} size={38} />
        </div>

        {total !== null && !canRoll && (
          <div
            className={[
              'ml-0.5 min-w-[28px] h-7 px-1.5 rounded-lg flex items-center justify-center font-black text-sm shadow-inner',
              isSeven
                ? 'bg-red-500/25 text-red-300 border border-red-400/40'
                : 'bg-slate-800 text-amber-300 border border-slate-700',
            ].join(' ')}
          >
            {total}
          </div>
        )}

        {canRoll && (
          <span className="ml-1 text-xs font-black uppercase tracking-wide text-slate-950 pr-0.5">
            Roll!
          </span>
        )}
      </button>
    </div>
  );
};
