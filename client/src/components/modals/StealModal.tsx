import React from 'react';
import { Hand } from 'lucide-react';
import { PLAYER_COLOR_HEX } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';

export const StealModal: React.FC = () => {
  const { gameState, stealFrom } = useGameStore();

  const shouldShow =
    Boolean(gameState) &&
    gameState?.phase === 'STEAL' &&
    gameState.activePlayerId === gameState.myPlayerId &&
    gameState.stealCandidates.length > 0;

  if (!shouldShow || !gameState) return null;

  const candidates = gameState.players.filter((p) =>
    gameState.stealCandidates.includes(p.id)
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-gradient-to-r from-slate-800 to-slate-700 text-white px-5 py-3.5 flex items-center gap-2.5">
          <Hand className="w-5 h-5 text-amber-300" />
          <div>
            <h2
              className="text-lg font-black leading-tight"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              Steal a Resource
            </h2>
            <p className="text-xs text-slate-300 font-semibold">
              Choose an adjacent player to steal 1 random card from
            </p>
          </div>
        </div>

        <div className="p-5 space-y-2.5">
          {candidates.map((player) => {
            const palette = PLAYER_COLOR_HEX[player.color];
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => stealFrom(player.id)}
                className="w-full p-3.5 rounded-xl border-2 border-slate-200 hover:border-sky-500 hover:bg-sky-50/50 flex items-center justify-between transition cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl border-2"
                    style={{
                      backgroundColor: palette.light,
                      borderColor: palette.fill,
                    }}
                  >
                    {player.avatar}
                  </div>
                  <div className="text-left">
                    <div className="font-extrabold text-slate-900">{player.name}</div>
                    <div className="text-xs font-semibold text-slate-500">
                      {player.resourceCount} card{player.resourceCount === 1 ? '' : 's'} in hand
                    </div>
                  </div>
                </div>

                <span className="px-3 py-1.5 rounded-lg bg-slate-900 group-hover:bg-sky-600 text-white text-xs font-extrabold transition">
                  Steal
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
