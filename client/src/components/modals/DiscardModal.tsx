import React, { useEffect, useState } from 'react';
import { AlertTriangle, Minus, Plus } from 'lucide-react';
import {
  EMPTY_RESOURCES,
  RESOURCES,
  RESOURCE_META,
  type ResourceMap,
  type ResourceType,
} from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { ResourceIcon } from '../icons/ResourceIcons';

export const DiscardModal: React.FC = () => {
  const { gameState, discardResources } = useGameStore();
  const [selected, setSelected] = useState<ResourceMap>(EMPTY_RESOURCES);

  const me = gameState?.players.find((p) => p.id === gameState.myPlayerId) ?? null;
  const shouldShow =
    Boolean(gameState) &&
    gameState?.phase === 'DISCARD' &&
    Boolean(me) &&
    (me?.mustDiscardCount ?? 0) > 0 &&
    !me?.hasDiscarded;

  useEffect(() => {
    if (shouldShow) {
      setSelected(EMPTY_RESOURCES());
    }
  }, [shouldShow, me?.mustDiscardCount]);

  if (!shouldShow || !gameState || !me) return null;

  const targetCount = me.mustDiscardCount;
  const totalSelected = RESOURCES.reduce((sum, r) => sum + selected[r], 0);
  const remaining = targetCount - totalSelected;

  const adjust = (res: ResourceType, delta: number) => {
    setSelected((prev) => {
      const max = gameState.myResources[res] ?? 0;
      const nextVal = Math.max(0, Math.min(max, prev[res] + delta));
      if (delta > 0 && totalSelected >= targetCount) return prev;
      return { ...prev, [res]: nextVal };
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-amber-300 shadow-xl w-full max-w-md max-h-full overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="discard-heading">
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white px-5 py-3.5 flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5" />
          <div>
            <h2
              id="discard-heading" className="text-lg font-black leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Discard after a seven
            </h2>
            <p className="text-xs font-bold text-amber-100">
              Select {targetCount} resource cards to discard
            </p>
          </div>
        </div>

        <div className="p-5 space-y-3">
          <div role="status" className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-sm font-extrabold text-amber-900">
            <span>Selected: {totalSelected} / {targetCount}</span>
            <span>{remaining > 0 ? `${remaining} more needed` : 'Ready!'}</span>
          </div>

          <div className="space-y-2">
            {RESOURCES.map((res) => {
              const have = gameState.myResources[res] ?? 0;
              const val = selected[res];
              return (
                <div
                  key={res}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50"
                >
                  <div className="flex items-center gap-2.5">
                    <ResourceIcon type={res} size={24} />
                    <div>
                      <div className="text-sm font-extrabold text-slate-800">
                        {RESOURCE_META[res].label}
                      </div>
                      <div className="text-xs font-semibold text-slate-500">
                        You have: {have}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={val <= 0}
                      aria-label={`Remove ${RESOURCE_META[res].label} from discard`}
                      onClick={() => adjust(res, -1)}
                      className="w-10 h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center font-black text-slate-900">{val}</span>
                    <button
                      type="button"
                      disabled={val >= have || totalSelected >= targetCount}
                      aria-label={`Discard another ${RESOURCE_META[res].label}`}
                      onClick={() => adjust(res, 1)}
                      className="w-10 h-10 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={totalSelected !== targetCount}
            onClick={() => discardResources(selected)}
            className={`w-full py-3 rounded-xl font-black text-sm border-b-4 transition ${
              totalSelected === targetCount
                ? 'bg-[#37b24d] hover:bg-[#2f9e44] text-white border-[#237032] cursor-pointer'
                : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            }`}
          >
            Confirm Discard ({totalSelected}/{targetCount})
          </button>
        </div>
      </div>
    </div>
  );
};
