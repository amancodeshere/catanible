import React from 'react';
import { PLAYER_COLOR_HEX, RESOURCES, type ResourceMap } from '@catanible/shared';
import { ArrowRight, Check, RefreshCw, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ResourceIcon } from '../icons/ResourceIcons';

function renderResourceList(map: ResourceMap) {
  const nonZero = RESOURCES.filter((r) => map[r] > 0);
  if (nonZero.length === 0) {
    return <span className="text-[11px] text-slate-500 italic">None</span>;
  }
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {nonZero.map((res) => (
        <span
          key={res}
          className="inline-flex items-center gap-0.5 rounded bg-slate-800 border border-slate-700 px-1 py-0.5 text-[11px] font-extrabold text-white"
        >
          <ResourceIcon type={res} size={13} />
          <span>{map[res]}</span>
        </span>
      ))}
    </div>
  );
}

export const ActiveTradesStrip: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const respondTrade = useGameStore((s) => s.respondTrade);
  const confirmTrade = useGameStore((s) => s.confirmTrade);
  const cancelTrade = useGameStore((s) => s.cancelTrade);
  const openCounterOffer = useGameStore((s) => s.openCounterOffer);

  if (!gameState) return null;

  const openTrades = gameState.activeTrades.filter((t) => t.status === 'open');
  if (openTrades.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5 shrink-0 max-h-48 overflow-y-auto catan-scroll">
      {openTrades.map((offer) => {
        const proposer = gameState.players.find((p) => p.id === offer.fromPlayerId);
        const proposerColor = proposer ? PLAYER_COLOR_HEX[proposer.color].fill : '#94a3b8';
        const isProposer = offer.fromPlayerId === myPlayerId;
        const isTargeted =
          offer.targetPlayerIds === null ||
          (myPlayerId !== null && offer.targetPlayerIds.includes(myPlayerId));
        const myResponse = myPlayerId ? offer.responses[myPlayerId] : undefined;

        const acceptedResponders = Object.entries(offer.responses)
          .filter(([, status]) => status === 'accepted')
          .map(([pid]) => gameState.players.find((p) => p.id === pid))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));

        return (
          <div
            key={offer.id}
            className="rounded-xl border border-amber-400/40 bg-slate-900/95 p-2 shadow-md"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: proposerColor }}
                />
                <span className="text-xs font-extrabold text-white truncate">
                  {proposer?.name ?? 'Player'}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Trade Offer
                </span>
              </div>

              {isProposer && (
                <button
                  type="button"
                  onClick={() => cancelTrade(offer.id)}
                  className="rounded-md bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 hover:text-rose-200 transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            {/* Gives -> Wants */}
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400">Gives</span>
                {renderResourceList(offer.give)}
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400">Wants</span>
                {renderResourceList(offer.want)}
              </div>
            </div>

            {/* Per-player response chips */}
            <div className="flex items-center gap-1 flex-wrap mb-1.5">
              {Object.entries(offer.responses).map(([pid, status]) => {
                const responder = gameState.players.find((p) => p.id === pid);
                if (!responder) return null;
                const badgeClass =
                  status === 'accepted'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : status === 'declined'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30 line-through opacity-70'
                      : 'bg-slate-800 text-slate-400 border-slate-700';
                return (
                  <span
                    key={pid}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${badgeClass}`}
                  >
                    {responder.name}
                  </span>
                );
              })}
            </div>

            {/* Actions */}
            {isProposer && acceptedResponders.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {acceptedResponders.map((responder) => (
                  <button
                    key={responder.id}
                    type="button"
                    onClick={() => confirmTrade(offer.id, responder.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2 py-1 text-[11px] font-extrabold text-white transition cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    Confirm with {responder.name}
                  </button>
                ))}
              </div>
            )}

            {!isProposer && isTargeted && myResponse === 'pending' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => respondTrade(offer.id, 'accepted')}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2 py-1 text-[11px] font-extrabold text-white transition cursor-pointer"
                >
                  <Check className="w-3 h-3" />
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => respondTrade(offer.id, 'declined')}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-rose-600/85 hover:bg-rose-500 px-2 py-1 text-[11px] font-extrabold text-white transition cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => openCounterOffer(offer)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2 py-1 text-[11px] font-bold text-slate-200 transition cursor-pointer"
                  title="Counter Offer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Counter
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
