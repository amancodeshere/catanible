import React from 'react';
import { PLAYER_COLOR_HEX, RESOURCES, canAfford, type ClientGameState, type ResourceMap } from '@catanible/shared';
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
          className="inline-flex items-center gap-0.5 rounded bg-white border border-amber-900/20 px-1 py-0.5 text-xs font-extrabold"
        >
          <ResourceIcon type={res} size={13} />
          <span>{map[res]}</span>
        </span>
      ))}
    </div>
  );
}

export function ActiveTradesStrip({ openTrades }: { openTrades: ClientGameState['activeTrades'] }) {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const respondTrade = useGameStore((s) => s.respondTrade);
  const confirmTrade = useGameStore((s) => s.confirmTrade);
  const cancelTrade = useGameStore((s) => s.cancelTrade);
  const openCounterOffer = useGameStore((s) => s.openCounterOffer);

  if (!gameState) return null;

  return (
    <div className="game-feed-scroll game-offers catan-scroll" tabIndex={0} aria-label="Open trade offers">
      {openTrades.map((offer) => {
        const proposer = gameState.players.find((p) => p.id === offer.fromPlayerId);
        const proposerColor = proposer ? PLAYER_COLOR_HEX[proposer.color].fill : '#94a3b8';
        const isProposer = offer.fromPlayerId === myPlayerId;
        const isTargeted =
          offer.targetPlayerIds === null ||
          (myPlayerId !== null && offer.targetPlayerIds.includes(myPlayerId));
        const canAccept = canAfford(gameState.myResources, offer.want);
        const myResponse = myPlayerId ? offer.responses[myPlayerId] : undefined;

        const acceptedResponders = Object.entries(offer.responses)
          .filter(([, status]) => status === 'accepted')
          .map(([pid]) => gameState.players.find((p) => p.id === pid))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));

        return (
          <div
            key={offer.id}
            className="game-offer"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: proposerColor }}
                />
                <span className="text-sm font-extrabold truncate">
                  {proposer?.name ?? 'Player'}
                </span>
                <span className="text-xs font-bold text-amber-900">
                  Trade Offer
                </span>
              </div>

              {isProposer && (
                <button
                  type="button"
                  onClick={() => cancelTrade(offer.id)}
                  className="rounded-md bg-white hover:bg-rose-100 border border-rose-800/40 px-1.5 py-0.5 text-xs font-bold text-rose-900 transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            {/* Gives -> Wants */}
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-slate-700">{isProposer ? 'You give' : isTargeted ? 'You receive' : 'Gives'}</span>
                {renderResourceList(offer.give)}
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-slate-700">{isProposer ? 'You receive' : isTargeted ? 'You give' : 'Wants'}</span>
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
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-500/40'
                    : status === 'declined'
                      ? 'bg-rose-100 text-rose-900 border-rose-500/30'
                      : 'bg-white text-slate-700 border-slate-300';
                return (
                  <span
                    key={pid}
                    className={`rounded px-1.5 py-0.5 text-xs font-bold border ${badgeClass}`}
                  >
                    {responder.name} · {status === 'pending' ? 'waiting' : status}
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
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 hover:bg-emerald-700 px-2 py-1 text-[11px] font-extrabold text-white transition cursor-pointer"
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
                  disabled={!canAccept}
                  title={canAccept ? undefined : 'You do not have the requested cards'}
                  onClick={() => respondTrade(offer.id, 'accepted')}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-800 hover:bg-emerald-700 px-2 py-1 text-[11px] font-extrabold text-white transition cursor-pointer disabled:opacity-55 disabled:cursor-default"
                >
                  <Check className="w-3 h-3" />
                  {canAccept ? 'Accept' : 'Missing cards'}
                </button>
                <button
                  type="button"
                  onClick={() => respondTrade(offer.id, 'declined')}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-rose-800 hover:bg-rose-700 px-2 py-1 text-[11px] font-extrabold text-white transition cursor-pointer"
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
}
