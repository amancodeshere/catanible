import React from 'react';
import { PLAYER_COLOR_HEX } from '@catanible/shared';
import { Layers, Route, Shield, Sparkles, WifiOff } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { TrophyIcon } from '../icons/ResourceIcons';

export const PlayerCardsPanel: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);

  if (!gameState) return null;

  return (
    <div className="flex flex-col gap-1.5 shrink-0">
      {gameState.players.map((player) => {
        const palette = PLAYER_COLOR_HEX[player.color];
        const isActive = player.id === gameState.activePlayerId;
        const isMe = player.id === myPlayerId;
        const isDiscarding =
          gameState.phase === 'DISCARD' && player.mustDiscardCount > 0 && !player.hasDiscarded;

        return (
          <div
            key={player.id}
            className={[
              'relative rounded-xl border bg-slate-900/95 px-2.5 py-2 transition-all duration-200 overflow-hidden',
              isActive
                ? 'border-amber-400/80 shadow-lg shadow-amber-500/10 animate-pulse-ring'
                : 'border-slate-800 hover:border-slate-700',
            ].join(' ')}
          >
            {/* Color-coded left bar */}
            <div
              className="absolute left-0 top-0 bottom-0 w-1.5"
              style={{ backgroundColor: palette.fill }}
            />

            <div className="pl-2 flex items-center justify-between gap-2">
              {/* Avatar + Name + Badges */}
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-base shrink-0 shadow-sm bg-slate-800"
                  style={{
                    boxShadow: `0 0 0 2.5px ${palette.fill}`,
                  }}
                >
                  {player.avatar}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-sm text-white truncate max-w-[115px]">
                      {player.name}
                    </span>

                    {isMe && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500/25 text-amber-300 border border-amber-400/40">
                        YOU
                      </span>
                    )}

                    {player.isBot && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-400/35">
                        BOT
                      </span>
                    )}

                    {!player.connected && !player.isBot && (
                      <span title="Disconnected" className="text-rose-400">
                        <WifiOff className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>

                  {/* Stat Pills */}
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-200 tabular-nums"
                      title="Resource Cards"
                    >
                      <Layers className="w-3 h-3 text-amber-300" />
                      {player.resourceCount}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-200 tabular-nums"
                      title="Development Cards"
                    >
                      <Sparkles className="w-3 h-3 text-indigo-300" />
                      {player.devCardCount}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-200 tabular-nums"
                      title="Played Knights"
                    >
                      <Shield className="w-3 h-3 text-rose-300" />
                      {player.playedKnights}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-200 tabular-nums"
                      title="Longest Road Length"
                    >
                      <Route className="w-3 h-3 text-emerald-300" />
                      {player.longestRoadLength}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right side: Trophies + VP */}
              <div className="flex flex-col items-end gap-1 shrink-0">
                <div className="flex items-center gap-1">
                  {player.hasLongestRoad && (
                    <span
                      title="Longest Road (+2 VP)"
                      className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-500/20 border border-amber-400/50"
                    >
                      <TrophyIcon type="longestRoad" size={16} />
                    </span>
                  )}
                  {player.hasLargestArmy && (
                    <span
                      title="Largest Army (+2 VP)"
                      className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-rose-500/20 border border-rose-400/50"
                    >
                      <TrophyIcon type="largestArmy" size={16} />
                    </span>
                  )}

                  <div className="flex items-baseline gap-0.5 rounded-lg bg-slate-800 border border-slate-700 px-2 py-0.5">
                    <span className="text-sm font-black text-white tabular-nums">
                      {player.visibleVP}
                    </span>
                    {isMe && gameState.myHiddenVP > 0 && (
                      <span className="text-[11px] font-extrabold text-amber-300 tabular-nums">
                        (+{gameState.myHiddenVP})
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-slate-400 ml-0.5">VP</span>
                  </div>
                </div>

                {isDiscarding && (
                  <span className="text-[10px] font-extrabold text-amber-300 animate-pulse">
                    Discarding ({player.mustDiscardCount})...
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
