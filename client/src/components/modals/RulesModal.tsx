import React from 'react';
import { BookOpen, X } from 'lucide-react';
import { BUILD_COSTS, RESOURCES, type ResourceType } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { PieceIcon, ResourceIcon, TrophyIcon } from '../icons/ResourceIcons';

const COST_ITEMS: Array<{
  key: keyof typeof BUILD_COSTS;
  label: string;
  vp: string;
  pieceType?: 'road' | 'settlement' | 'city';
}> = [
  { key: 'road', label: 'Road', vp: 'Longest Road (5+)', pieceType: 'road' },
  { key: 'settlement', label: 'Settlement', vp: '1 VP', pieceType: 'settlement' },
  { key: 'city', label: 'City (Upgrade)', vp: '2 VP', pieceType: 'city' },
  { key: 'devCard', label: 'Development Card', vp: 'Special / VP' },
];

export const RulesModal: React.FC = () => {
  const { activeModal, setActiveModal } = useGameStore();

  if (activeModal !== 'rules') return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#1971c2] to-[#2ea3dd] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            <h2
              className="text-lg font-black"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              How to Play Catanible
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-1 rounded-lg hover:bg-white/20 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto text-sm text-slate-700">
          {/* Building Costs */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
              Building Costs
            </h3>
            <p className="mb-3 text-xs text-slate-700">
              After rolling, choose a highlighted edge, corner, or settlement on the map to build.
              Marked causeways use the same cost and rules as roads.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COST_ITEMS.map((item) => {
                const cost = BUILD_COSTS[item.key];
                const entries = RESOURCES.filter((r) => cost[r] > 0);
                return (
                  <div
                    key={item.key}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      {item.pieceType ? (
                        <PieceIcon type={item.pieceType} color="blue" size={24} />
                      ) : (
                        <span className="w-6 h-6 rounded-md bg-amber-100 border border-amber-300 flex items-center justify-center text-xs font-black text-amber-800">
                          ?
                        </span>
                      )}
                      <div>
                        <div className="font-extrabold text-slate-900">{item.label}</div>
                        <div className="text-[11px] font-semibold text-slate-500">{item.vp}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {entries.map((res: ResourceType) => (
                        <span
                          key={res}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-xs font-black"
                        >
                          {cost[res]}
                          <ResourceIcon type={res} size={14} />
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Victory Points */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/50 space-y-1.5">
              <div className="flex items-center gap-2 font-black text-amber-900">
                <TrophyIcon type="longestRoad" size={18} />
                Longest Road (+2 VP)
              </div>
              <p className="text-xs text-slate-600">
                First player to build a continuous road of 5 or more segments claims the Longest Road trophy.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 space-y-1.5">
              <div className="flex items-center gap-2 font-black text-rose-900">
                <TrophyIcon type="largestArmy" size={18} />
                Largest Army (+2 VP)
              </div>
              <p className="text-xs text-slate-600">
                First player to play 3 or more Knight development cards claims the Largest Army trophy.
              </p>
            </div>
          </div>

          {/* Turn & Robber */}
          <div className="space-y-2 bg-slate-50 rounded-xl border border-slate-200 p-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Turn Flow &amp; Special Rules
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs font-medium text-slate-600">
              <li>
                <strong>Setup:</strong> Each player places 2 settlements and 2 roads in snake order (1→N, then N→1). Your second settlement grants starting resources.
              </li>
              <li>
                <strong>Roll Dice:</strong> All players with settlements (1 card) or cities (2 cards) adjacent to matching number hexes collect resources.
              </li>
              <li>
                <strong>Rolling a 7:</strong> Players with more than the discard limit (7 by default) must discard half their cards. The active player moves the Robber and steals 1 card from an adjacent opponent.
              </li>
              <li>
                <strong>Harbors:</strong> Build on one of the coastal corners connected to a port for its 3:1 or resource-specific 2:1 trade rate.
              </li>
            </ul>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
