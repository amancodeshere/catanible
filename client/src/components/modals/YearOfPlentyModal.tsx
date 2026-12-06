import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { RESOURCES, RESOURCE_META, type ResourceType } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { ResourceCard } from '../icons/ResourceIcons';

export const YearOfPlentyModal: React.FC = () => {
  const { gameState, selectYearOfPlenty } = useGameStore();
  const [picks, setPicks] = useState<ResourceType[]>([]);

  const shouldShow =
    Boolean(gameState) &&
    gameState?.phase === 'YEAR_OF_PLENTY' &&
    gameState.activePlayerId === gameState.myPlayerId;

  useEffect(() => {
    if (shouldShow) {
      setPicks([]);
    }
  }, [shouldShow]);

  if (!shouldShow || !gameState) return null;

  const countPicked = (res: ResourceType) => picks.filter((p) => p === res).length;

  const handlePick = (res: ResourceType) => {
    const bankAvail = gameState.bank[res] ?? 0;
    const alreadyPicked = countPicked(res);
    if (alreadyPicked >= bankAvail) return;

    if (picks.length < 2) {
      setPicks((prev) => [...prev, res]);
    } else {
      setPicks((prev) => [prev[1], res]);
    }
  };

  const handleConfirm = () => {
    if (picks.length === 2) {
      selectYearOfPlenty([picks[0], picks[1]]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-emerald-300 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-5 py-3.5 flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-amber-300" />
          <div>
            <h2
              className="text-lg font-black leading-tight"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              Year of Plenty
            </h2>
            <p className="text-xs text-emerald-100 font-semibold">
              Choose any 2 resource cards from the bank
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {RESOURCES.map((res) => {
              const bankAvail = gameState.bank[res] ?? 0;
              const pickedCount = countPicked(res);
              const disabled = pickedCount >= bankAvail;
              return (
                <div key={res} className="flex flex-col items-center gap-1">
                  <ResourceCard
                    type={res}
                    count={bankAvail}
                    selected={pickedCount > 0}
                    disabled={disabled}
                    onClick={() => handlePick(res)}
                    size="md"
                  />
                  {pickedCount > 0 && (
                    <span className="text-[11px] font-black text-emerald-700">
                      +{pickedCount}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 px-4 py-2.5 flex items-center justify-between text-sm">
            <span className="font-bold text-slate-600">
              Selected:{' '}
              {picks.length === 0
                ? 'None'
                : picks.map((p) => RESOURCE_META[p].label).join(' + ')}
            </span>
            {picks.length > 0 && (
              <button
                type="button"
                onClick={() => setPicks([])}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={picks.length !== 2}
            onClick={handleConfirm}
            className={`w-full py-3 rounded-xl font-black text-sm border-b-4 transition ${
              picks.length === 2
                ? 'bg-[#37b24d] hover:bg-[#2f9e44] text-white border-[#237032] cursor-pointer'
                : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            }`}
          >
            Take 2 Resources ({picks.length}/2)
          </button>
        </div>
      </div>
    </div>
  );
};
