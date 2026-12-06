import React, { useEffect, useState } from 'react';
import { ArrowLeft, Medal, RefreshCw, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '@catanible/shared';
import { useGameStore } from '../store/gameStore';

export const LeaderboardPage: React.FC = () => {
  const { setScreen } = useGameStore();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) {
        throw new Error(`Failed to load leaderboard (${res.status})`);
      }
      const data = (await res.json()) as LeaderboardEntry[];
      setEntries(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leaderboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLeaderboard();
  }, []);

  return (
    <div className="min-h-screen bg-[#f0f6fc] text-slate-800 flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-[#1971c2] via-[#1c7ed6] to-[#2ea3dd] text-white shadow-md border-b-4 border-[#145591]">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div className="flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-300" />
              <h1
                className="text-2xl font-black"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                Global Leaderboard
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchLeaderboard()}
            className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
        <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-slate-500 font-bold">
              Loading rankings...
            </div>
          ) : error ? (
            <div className="p-12 text-center">
              <p className="text-rose-600 font-bold">{error}</p>
              <button
                type="button"
                onClick={() => void fetchLeaderboard()}
                className="mt-3 px-4 py-2 rounded-xl bg-sky-600 text-white font-bold text-sm cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-12 text-center">
              <Medal className="w-10 h-10 text-amber-400 mx-auto mb-2" />
              <p className="font-bold text-slate-700">No ranked matches recorded yet</p>
              <p className="text-sm text-slate-500 mt-1">
                Finish a match to claim your spot on the Catanible leaderboard!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 bg-slate-50">
                    <th className="py-3.5 px-4 w-16">Rank</th>
                    <th className="py-3.5 px-4">Player</th>
                    <th className="py-3.5 px-4 text-right">Elo</th>
                    <th className="py-3.5 px-4 text-right">Wins</th>
                    <th className="py-3.5 px-4 text-right">Games</th>
                    <th className="py-3.5 px-4 text-right">Win Rate</th>
                    <th className="py-3.5 px-4 text-right">Total VP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {entries.map((entry, index) => {
                    const rank = index + 1;
                    const winRate =
                      entry.gamesPlayed > 0
                        ? Math.round((entry.wins / entry.gamesPlayed) * 100)
                        : 0;
                    const medal =
                      rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

                    return (
                      <tr key={`${entry.name}-${index}`} className="hover:bg-sky-50/40 transition">
                        <td className="py-3 px-4 font-black text-slate-700">
                          {medal ? (
                            <span className="text-xl">{medal}</span>
                          ) : (
                            <span className="text-slate-400">#{rank}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg">
                              {entry.avatar}
                            </span>
                            <span className="font-extrabold text-slate-900">{entry.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 font-black">
                            {Math.round(entry.elo)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-emerald-700">
                          {entry.wins}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-600">
                          {entry.gamesPlayed}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-700">
                          {winRate}%
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-amber-700">
                          {entry.totalVP}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
