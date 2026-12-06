import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Building2, Minus, Plus, Users, X } from 'lucide-react';
import {
  EMPTY_RESOURCES,
  PLAYER_COLOR_HEX,
  RESOURCES,
  RESOURCE_META,
  type ResourceMap,
  type ResourceType,
} from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { ResourceIcon } from '../icons/ResourceIcons';

export const TradeModal: React.FC = () => {
  const {
    activeModal,
    gameState,
    counterOfferTarget,
    setActiveModal,
    bankTrade,
    createTradeOffer,
  } = useGameStore();

  const [mode, setMode] = useState<'players' | 'bank'>('players');
  const [give, setGive] = useState<ResourceMap>(EMPTY_RESOURCES);
  const [want, setWant] = useState<ResourceMap>(EMPTY_RESOURCES);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);

  const opponents = useMemo(
    () =>
      gameState
        ? gameState.players.filter((p) => p.id !== gameState.myPlayerId)
        : [],
    [gameState]
  );

  useEffect(() => {
    if (activeModal !== 'trade' || !gameState) return;

    if (counterOfferTarget) {
      setMode('players');
      // Pre-fill: what they wanted becomes what we give (clamped to what we have)
      const nextGive = EMPTY_RESOURCES();
      const nextWant = EMPTY_RESOURCES();
      for (const r of RESOURCES) {
        nextGive[r] = Math.min(counterOfferTarget.want[r] ?? 0, gameState.myResources[r] ?? 0);
        nextWant[r] = counterOfferTarget.give[r] ?? 0;
      }
      setGive(nextGive);
      setWant(nextWant);
      setSelectedTargets([counterOfferTarget.fromPlayerId]);
    } else {
      setGive(EMPTY_RESOURCES());
      setWant(EMPTY_RESOURCES());
      setSelectedTargets(opponents.map((o) => o.id));
    }
  }, [activeModal, counterOfferTarget, gameState?.gameId]);

  if (activeModal !== 'trade' || !gameState) return null;

  const myResources = gameState.myResources;
  const ratios = gameState.legalActions.tradeRatios;

  const giveEntries = RESOURCES.filter((r) => give[r] > 0);
  const wantEntries = RESOURCES.filter((r) => want[r] > 0);

  // Bank trade validation: 1 give resource at exact ratio, 1 receive resource at amount 1
  const bankGiveRes: ResourceType | null = giveEntries.length === 1 ? giveEntries[0] : null;
  const bankWantRes: ResourceType | null = wantEntries.length === 1 ? wantEntries[0] : null;
  const bankRatio = bankGiveRes ? ratios[bankGiveRes] : 4;
  const canSubmitBank =
    mode === 'bank' &&
    bankGiveRes !== null &&
    bankWantRes !== null &&
    bankGiveRes !== bankWantRes &&
    give[bankGiveRes] === bankRatio &&
    want[bankWantRes] === 1 &&
    (myResources[bankGiveRes] ?? 0) >= bankRatio &&
    (gameState.bank[bankWantRes] ?? 0) >= 1;

  const totalGive = RESOURCES.reduce((acc, r) => acc + give[r], 0);
  const totalWant = RESOURCES.reduce((acc, r) => acc + want[r], 0);
  const canSubmitPlayers =
    mode === 'players' &&
    totalGive > 0 &&
    totalWant > 0 &&
    selectedTargets.length > 0 &&
    gameState.legalActions.canTrade;

  const handleAdjustGive = (res: ResourceType, delta: number) => {
    if (mode === 'bank') {
      const ratio = ratios[res];
      if (delta > 0) {
        if ((myResources[res] ?? 0) < ratio) return;
        const next = EMPTY_RESOURCES();
        next[res] = ratio;
        setGive(next);
      } else {
        setGive(EMPTY_RESOURCES());
      }
      return;
    }

    setGive((prev) => {
      const max = myResources[res] ?? 0;
      const nextVal = Math.max(0, Math.min(max, prev[res] + delta));
      return { ...prev, [res]: nextVal };
    });
  };

  const handleAdjustWant = (res: ResourceType, delta: number) => {
    if (mode === 'bank') {
      if (delta > 0) {
        const next = EMPTY_RESOURCES();
        next[res] = 1;
        setWant(next);
      } else {
        setWant(EMPTY_RESOURCES());
      }
      return;
    }

    setWant((prev) => {
      const nextVal = Math.max(0, Math.min(12, prev[res] + delta));
      return { ...prev, [res]: nextVal };
    });
  };

  const toggleTarget = (id: string) => {
    setSelectedTargets((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSwitchMode = (nextMode: 'players' | 'bank') => {
    setMode(nextMode);
    setGive(EMPTY_RESOURCES());
    setWant(EMPTY_RESOURCES());
  };

  const handleSubmit = () => {
    if (mode === 'bank' && canSubmitBank && bankGiveRes && bankWantRes) {
      bankTrade(bankGiveRes, bankRatio, bankWantRes);
      setActiveModal('none');
    } else if (mode === 'players' && canSubmitPlayers) {
      const allSelected = selectedTargets.length === opponents.length;
      createTradeOffer(
        give,
        want,
        allSelected ? null : selectedTargets,
        counterOfferTarget?.id
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1971c2] to-[#2ea3dd] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowRightLeft className="w-5 h-5" />
            <h2
              className="text-lg font-black"
              style={{ fontFamily: "'Nunito', sans-serif" }}
            >
              {counterOfferTarget ? 'Counter Trade Offer' : 'Trade Resources'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-1 rounded-lg hover:bg-white/20 transition cursor-pointer"
            aria-label="Close trade modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Column Body */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left: Give */}
          <div className="md:col-span-4 bg-slate-50 rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-rose-700">
                You Give
              </span>
              <span className="text-xs font-bold text-slate-500">Total: {totalGive}</span>
            </div>
            <div className="space-y-2">
              {RESOURCES.map((res) => {
                const have = myResources[res] ?? 0;
                const val = give[res];
                const step = mode === 'bank' ? ratios[res] : 1;
                const canInc = mode === 'bank' ? have >= step && val === 0 : val < have;

                return (
                  <div
                    key={res}
                    className="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <ResourceIcon type={res} size={22} />
                      <div>
                        <div className="text-xs font-extrabold text-slate-800">
                          {RESOURCE_META[res].label}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          In hand: {have}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={val <= 0}
                        onClick={() => handleAdjustGive(res, -step)}
                        aria-label={`Decrease give ${RESOURCE_META[res].label}`}
                        className="w-6 h-6 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-950 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-black text-slate-900">
                        {val}
                      </span>
                      <button
                        type="button"
                        disabled={!canInc}
                        onClick={() => handleAdjustGive(res, step)}
                        aria-label={`Increase give ${RESOURCE_META[res].label}`}
                        className="w-6 h-6 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-950 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Middle: Mode Toggle & Ports / Targets */}
          <div className="md:col-span-4 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => handleSwitchMode('players')}
                className={`py-2 px-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  mode === 'players'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Players
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('bank')}
                className={`py-2 px-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  mode === 'bank'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Bank / Ports
              </button>
            </div>

            {mode === 'bank' ? (
              <div className="flex-1 bg-sky-50/60 rounded-xl border border-sky-200 p-3 space-y-2">
                <div className="text-xs font-black uppercase tracking-wider text-sky-900">
                  Your Harbor Ratios
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {RESOURCES.map((res) => (
                    <div
                      key={res}
                      className="flex items-center justify-between bg-white rounded-lg border border-sky-100 px-2 py-1 text-xs"
                    >
                      <span className="flex items-center gap-1 font-bold text-slate-700">
                        <ResourceIcon type={res} size={15} />
                        {RESOURCE_META[res].label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-black text-[10px] ${
                          ratios[res] === 2
                            ? 'bg-emerald-100 text-emerald-800'
                            : ratios[res] === 3
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {ratios[res]}:1
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-sky-800 font-medium pt-1">
                  Select 1 resource to give at its port ratio and 1 resource to receive from the bank.
                </p>
              </div>
            ) : (
              <div className="flex-1 bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Offer To
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTargets(opponents.map((o) => o.id))}
                    className="text-[11px] font-bold text-sky-600 hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                </div>
                <div className="space-y-1.5">
                  {opponents.map((opp) => {
                    const checked = selectedTargets.includes(opp.id);
                    const palette = PLAYER_COLOR_HEX[opp.color];
                    return (
                      <label
                        key={opp.id}
                        className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer transition ${
                          checked
                            ? 'bg-white border-sky-400'
                            : 'bg-slate-100/60 border-slate-200 opacity-70'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: palette.fill }}
                          />
                          <span className="text-xs font-extrabold text-slate-800 truncate">
                            {opp.avatar} {opp.name}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTarget(opp.id)}
                          className="accent-sky-600"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Receive */}
          <div className="md:col-span-4 bg-slate-50 rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                You Receive
              </span>
              <span className="text-xs font-bold text-slate-500">Total: {totalWant}</span>
            </div>
            <div className="space-y-2">
              {RESOURCES.map((res) => {
                const val = want[res];
                const bankAvail = gameState.bank[res] ?? 0;
                const canInc =
                  mode === 'bank' ? val === 0 && bankAvail >= 1 && res !== bankGiveRes : val < 12;

                return (
                  <div
                    key={res}
                    className="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <ResourceIcon type={res} size={22} />
                      <div>
                        <div className="text-xs font-extrabold text-slate-800">
                          {RESOURCE_META[res].label}
                        </div>
                        {!gameState.settings.hideBankCards && (
                          <div className="text-[10px] font-semibold text-slate-400">
                            Bank: {bankAvail}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={val <= 0}
                        onClick={() => handleAdjustWant(res, -1)}
                        aria-label={`Decrease receive ${RESOURCE_META[res].label}`}
                        className="w-6 h-6 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-950 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-black text-slate-900">
                        {val}
                      </span>
                      <button
                        type="button"
                        disabled={!canInc}
                        onClick={() => handleAdjustWant(res, 1)}
                        aria-label={`Increase receive ${RESOURCE_META[res].label}`}
                        className="w-6 h-6 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-950 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="px-4 py-2 rounded-xl bg-white border-2 border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={mode === 'bank' ? !canSubmitBank : !canSubmitPlayers}
            onClick={handleSubmit}
            className={`px-5 py-2 rounded-xl font-black text-sm border-b-4 transition ${
              (mode === 'bank' ? canSubmitBank : canSubmitPlayers)
                ? 'bg-[#37b24d] hover:bg-[#2f9e44] text-white border-[#237032] cursor-pointer'
                : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            }`}
          >
            {mode === 'bank' ? 'Execute Bank Trade' : 'Send Trade Offer'}
          </button>
        </div>
      </div>
    </div>
  );
};
