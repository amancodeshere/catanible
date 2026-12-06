import React, { useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { RESOURCES, RESOURCE_META, type ResourceType } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { ResourceCard } from '../icons/ResourceIcons';

export const MonopolyModal: React.FC = () => {
  const { gameState, selectMonopoly } = useGameStore();
  const [selected, setSelected] = useState<ResourceType | null>(null);

  const shouldShow =
    Boolean(gameState) &&
    gameState?.phase === 'MONOPOLY' &&
    gameState.activePlayerId === gameState.myPlayerId;

  useEffect(() => {
    if (shouldShow) {
      setSelected(null);
    }
  }, [shouldShow]);

  if (!shouldShow || !gameState) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-purple-300 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-r from-purple-700 to-indigo-600 text-white px-5 py-3.5 flex items-center gap-2.5">
          <Coins className="w-5 h-5 text-amber-300" />
          <div>
            <h2
              className="text-lg font-black leading-tight"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              Monopoly
            </h2>
            <p className="text-xs text-purple-100 font-semibold">
              Claim all cards of 1 resource type from every opponent
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {RESOURCES.map((res) => (
              <ResourceCard
                key={res}
                type={res}
                selected={selected === res}
                onClick={() => setSelected(res)}
                size="md"
              />
            ))}
          </div>

          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && selectMonopoly(selected)}
            className={`w-full py-3 rounded-xl font-black text-sm border-b-4 transition ${
              selected
                ? 'bg-purple-600 hover:bg-purple-700 text-white border-purple-800 cursor-pointer'
                : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            }`}
          >
            {selected
              ? `Claim All ${RESOURCE_META[selected].label}`
              : 'Select a Resource Type'}
          </button>
        </div>
      </div>
    </div>
  );
};
