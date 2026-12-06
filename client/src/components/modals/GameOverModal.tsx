import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { BarChart3, Crown, Home, RotateCcw, Trophy } from 'lucide-react';
import { INITIAL_PIECES, PLAYER_COLOR_HEX } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { TrophyIcon } from '../icons/ResourceIcons';

const EXPECTED_PROBS: Record<number, number> = {
  2: 1 / 36,
  3: 2 / 36,
  4: 3 / 36,
  5: 4 / 36,
  6: 5 / 36,
  7: 6 / 36,
  8: 5 / 36,
  9: 4 / 36,
  10: 3 / 36,
  11: 2 / 36,
  12: 1 / 36,
};

const DICE_VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const GameOverModal: React.FC = () => {
  const { gameState, rematch, leaveRoom } = useGameStore();

  const isGameOver = Boolean(gameState && gameState.phase === 'GAME_OVER');

  useEffect(() => {
    if (!isGameOver) return;
    try {
      void confetti({
        particleCount: 110,
        spread: 75,
        origin: { y: 0.55 },
      });
    } catch {
      // Ignore confetti errors in headless/test environments
    }
  }, [isGameOver, gameState?.gameId]);

  if (!isGameOver || !gameState) return null;

  const winner =
    gameState.players.find((p) => p.id === gameState.winnerId) ?? gameState.players[0];
  const winnerPalette = PLAYER_COLOR_HEX[winner.color];

  const sortedPlayers = [...gameState.players].sort((a, b) => {
    if (a.id === winner.id) return -1;
    if (b.id === winner.id) return 1;
    return b.visibleVP - a.visibleVP;
  });

  const totalRolls = Math.max(1, gameState.stats.totalRolls);
  const maxDiceCount = Math.max(
    1,
    ...DICE_VALUES.map((n) =>
      Math.max(gameState.stats.diceCounts[n] ?? 0, totalRolls * EXPECTED_PROBS[n])
    )
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border-2 border-amber-300 shadow-2xl w-full max-w-3xl overflow-hidden my-4">
        {/* Winner Banner */}
        <div
          className="px-6 py-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{
            background: `linear-gradient(135deg, ${winnerPalette.fill} 0%, #1c7ed6 100%)`,
          }}
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-xs border-2 border-white/50 flex items-center justify-center text-4xl shadow-md">
              {winner.avatar}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 text-xs font-black uppercase tracking-wider mb-1">
                <Crown className="w-3.5 h-3.5" />
                Victory!
              </div>
              <h2
                className="text-2xl sm:text-3xl font-black leading-tight"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                {winner.name} Wins!
              </h2>
              <p className="text-xs sm:text-sm text-white/85 font-semibold">
                Reached {gameState.settings.vpToWin} Victory Points in{' '}
                {gameState.stats.turnsElapsed} turns
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-black/20 px-4 py-2.5 rounded-xl">
            <Trophy className="w-6 h-6 text-amber-300" />
            <div className="text-right">
              <div className="text-2xl font-black leading-none">
                {Math.max(winner.visibleVP, gameState.settings.vpToWin)}
              </div>
              <div className="text-[10px] uppercase font-bold tracking-wider text-white/80">
                Total VP
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* VP Breakdown Table */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2">
              Victory Point Breakdown
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-3 text-center">Settlements</th>
                    <th className="py-2.5 px-3 text-center">Cities</th>
                    <th className="py-2.5 px-3 text-center">Bonuses</th>
                    <th className="py-2.5 px-3 text-center">VP Cards</th>
                    <th className="py-2.5 px-3 text-right">Total VP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedPlayers.map((p) => {
                    const palette = PLAYER_COLOR_HEX[p.color];
                    const settlementsBuilt =
                      INITIAL_PIECES.settlements - p.piecesRemaining.settlements;
                    const citiesBuilt = INITIAL_PIECES.cities - p.piecesRemaining.cities;
                    const isMe = p.id === gameState.myPlayerId;
                    const isWinner = p.id === winner.id;
                    const hiddenVP = isMe
                      ? gameState.myHiddenVP
                      : isWinner
                      ? Math.max(0, gameState.settings.vpToWin - p.visibleVP)
                      : 0;
                    const totalVP = p.visibleVP + hiddenVP;

                    return (
                      <tr key={p.id} className={isWinner ? 'bg-amber-50/50' : ''}>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: palette.fill }}
                            />
                            <span className="text-base">{p.avatar}</span>
                            <span className="font-extrabold text-slate-900">{p.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                          {settlementsBuilt}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                          {citiesBuilt * 2}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-center gap-1">
                            {p.hasLongestRoad && <TrophyIcon type="longestRoad" size={16} />}
                            {p.hasLargestArmy && <TrophyIcon type="largestArmy" size={16} />}
                            {!p.hasLongestRoad && !p.hasLargestArmy && (
                              <span className="text-slate-300">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-amber-700">
                          {isMe || isWinner ? hiddenVP : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-slate-900">
                          {totalVP}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Dice Distribution Histogram */}
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-sky-600" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                  Dice Roll Distribution ({gameState.stats.totalRolls} Rolls)
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" /> Actual
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Expected
                </span>
              </div>
            </div>

            <svg viewBox="0 0 440 130" className="w-full h-36 overflow-visible">
              {DICE_VALUES.map((num, idx) => {
                const count = gameState.stats.diceCounts[num] ?? 0;
                const expected = totalRolls * EXPECTED_PROBS[num];
                const barH = (count / maxDiceCount) * 86;
                const expY = 96 - (expected / maxDiceCount) * 86;
                const x = idx * 38 + 18;
                const isSeven = num === 7;

                return (
                  <g key={num}>
                    <rect
                      x={x}
                      y={96 - barH}
                      width={24}
                      height={Math.max(2, barH)}
                      rx={4}
                      fill={isSeven ? '#f59e0b' : '#38bdf8'}
                    />
                    {count > 0 && (
                      <text
                        x={x + 12}
                        y={92 - barH}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="800"
                        fill="#334155"
                      >
                        {count}
                      </text>
                    )}
                    <circle
                      cx={x + 12}
                      cy={expY}
                      r={3.2}
                      fill="#ea580c"
                      stroke="#ffffff"
                      strokeWidth="1.2"
                    />
                    <text
                      x={x + 12}
                      y={114}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="800"
                      fill={num === 6 || num === 8 ? '#dc2626' : '#475569'}
                    >
                      {num}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={leaveRoom}
            className="px-4 py-2.5 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-100 text-slate-700 font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Back to Lobby
          </button>
          <button
            type="button"
            onClick={rematch}
            className="px-5 py-2.5 rounded-xl bg-[#37b24d] hover:bg-[#2f9e44] text-white font-black text-sm border-b-4 border-[#237032] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
};
