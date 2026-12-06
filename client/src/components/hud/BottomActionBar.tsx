import React from 'react';
import {
  BUILD_COSTS,
  DEV_CARD_META,
  RESOURCES,
  type DevCardInstance,
  type DevCardType,
  type ResourceMap,
} from '@catanible/shared';
import { ArrowLeftRight, Check, Dices, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DevCardIcon, PieceIcon, ResourceCard } from '../icons/ResourceIcons';
import { BuildCostTooltip } from './BuildCostTooltip';

function canAfford(resources: ResourceMap, cost: ResourceMap): boolean {
  return RESOURCES.every((r) => resources[r] >= cost[r]);
}

const DEV_CARD_ORDER: DevCardType[] = [
  'knight',
  'roadBuilding',
  'yearOfPlenty',
  'monopoly',
  'victoryPoint',
];

export const BottomActionBar: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const buildMode = useGameStore((s) => s.buildMode);
  const setBuildMode = useGameStore((s) => s.setBuildMode);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const rollDice = useGameStore((s) => s.rollDice);
  const endTurn = useGameStore((s) => s.endTurn);
  const buyDevCard = useGameStore((s) => s.buyDevCard);
  const playDevCard = useGameStore((s) => s.playDevCard);

  if (!gameState) return null;

  const me = gameState.players.find((p) => p.id === myPlayerId);
  const myColor = me?.color ?? 'red';
  const isMyTurn = gameState.activePlayerId === myPlayerId;
  const { phase, legalActions, myResources, myDevCards, devDeckCount } = gameState;

  const totalResources = RESOURCES.reduce((sum, r) => sum + (myResources[r] ?? 0), 0);
  const playableSet = new Set(legalActions.playableDevCardIds);

  // Group dev cards by type
  const devCardsByType = new Map<DevCardType, DevCardInstance[]>();
  for (const card of myDevCards) {
    const arr = devCardsByType.get(card.type) ?? [];
    arr.push(card);
    devCardsByType.set(card.type, arr);
  }

  const canRoad =
    isMyTurn &&
    phase === 'MAIN' &&
    canAfford(myResources, BUILD_COSTS.road) &&
    legalActions.legalRoadEdgeIds.length > 0 &&
    (me?.piecesRemaining.roads ?? 0) > 0;

  const canSettlement =
    isMyTurn &&
    phase === 'MAIN' &&
    canAfford(myResources, BUILD_COSTS.settlement) &&
    legalActions.legalSettlementVertexIds.length > 0 &&
    (me?.piecesRemaining.settlements ?? 0) > 0;

  const canCity =
    isMyTurn &&
    phase === 'MAIN' &&
    canAfford(myResources, BUILD_COSTS.city) &&
    legalActions.legalCityVertexIds.length > 0 &&
    (me?.piecesRemaining.cities ?? 0) > 0;

  const canBuyDev = isMyTurn && legalActions.canBuyDevCard;
  const canTrade = isMyTurn && legalActions.canTrade;
  const canRoll = isMyTurn && phase === 'PRE_ROLL' && legalActions.canRoll;
  const canEndTurn = isMyTurn && phase === 'MAIN' && legalActions.canEndTurn;

  return (
    <footer className="shrink-0 bg-slate-950/95 border-t border-slate-800 px-2.5 py-2 flex items-center justify-between gap-2 z-20 select-none overflow-x-auto catan-scroll">
      {/* Left: My 5 Resource Cards */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex flex-col items-center justify-center mr-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Hand
          </span>
          <span className="text-sm font-black text-white tabular-nums">{totalResources}</span>
        </div>

        {RESOURCES.map((res) => (
          <ResourceCard
            key={res}
            type={res}
            count={myResources[res]}
            disabled={myResources[res] === 0}
            size="sm"
          />
        ))}
      </div>

      {/* Center-Left: My Development Cards */}
      <div className="flex items-center gap-1.5 shrink-0">
        {myDevCards.length === 0 ? (
          <div className="hidden 2xl:flex items-center gap-1 rounded-xl border border-dashed border-slate-800 px-2.5 py-2 text-[11px] font-bold text-slate-600">
            <Sparkles className="w-3.5 h-3.5" />
            <span>No Dev Cards</span>
          </div>
        ) : (
          DEV_CARD_ORDER.map((type) => {
            const cards = devCardsByType.get(type);
            if (!cards || cards.length === 0) return null;
            const playableCard = cards.find((c) => playableSet.has(c.id));
            const meta = DEV_CARD_META[type];

            return (
              <div key={type} className="relative group">
                <button
                  type="button"
                  disabled={!playableCard}
                  onClick={() => {
                    if (playableCard) playDevCard(playableCard.id);
                  }}
                  className={[
                    'flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition-all',
                    playableCard
                      ? 'bg-indigo-600/30 hover:bg-indigo-500/40 border-indigo-400/70 text-indigo-100 cursor-pointer hover:-translate-y-0.5 shadow-md'
                      : 'bg-slate-900 border-slate-800 text-slate-400 opacity-70 cursor-default',
                  ].join(' ')}
                >
                  <DevCardIcon type={type} size={18} />
                  <span className="hidden sm:inline">{meta.label}</span>
                  {cards.length > 1 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-950/80 text-[10px] font-black text-amber-300">
                      ×{cards.length}
                    </span>
                  )}
                </button>

                {/* Hover description tooltip */}
                <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 z-40 w-52 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-700 shadow-xl p-2.5 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150">
                  <div className="text-xs font-extrabold text-white mb-0.5">{meta.label}</div>
                  <div className="text-[11px] leading-snug text-slate-300">{meta.description}</div>
                  {!playableCard && type !== 'victoryPoint' && (
                    <div className="mt-1 text-[10px] font-bold text-amber-300">
                      Cannot play right now
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Center-Right: Persistent Build & Action Toolbar */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Trade */}
        <button
          type="button"
          onClick={() => setActiveModal('trade')}
          disabled={!canTrade}
          title="Trade with Bank, Ports, or Players (T)"
          className={[
            'flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition',
            canTrade
              ? 'bg-sky-600/25 hover:bg-sky-500/35 border-sky-400/60 text-sky-100 cursor-pointer hover:-translate-y-0.5'
              : 'bg-slate-900 border-slate-800 text-slate-500 opacity-55 cursor-not-allowed',
          ].join(' ')}
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>Trade</span>
        </button>

        {/* Road */}
        <div className="relative group">
          <BuildCostTooltip item="road" />
          <button
            type="button"
            disabled={!canRoad}
            onClick={() => setBuildMode(buildMode === 'road' ? 'none' : 'road')}
            title="Build Road (1)"
            className={[
              'flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-extrabold transition',
              buildMode === 'road'
                ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg -translate-y-0.5 cursor-pointer'
                : canRoad
                  ? 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white cursor-pointer hover:-translate-y-0.5'
                  : 'bg-slate-900 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed',
            ].join(' ')}
          >
            <PieceIcon type="road" color={myColor} size={18} />
            <span className="hidden xl:inline">Road</span>
            <span className="text-[10px] opacity-80 tabular-nums">
              ({me?.piecesRemaining.roads ?? 0})
            </span>
          </button>
        </div>

        {/* Settlement */}
        <div className="relative group">
          <BuildCostTooltip item="settlement" />
          <button
            type="button"
            disabled={!canSettlement}
            onClick={() => setBuildMode(buildMode === 'settlement' ? 'none' : 'settlement')}
            title="Build Settlement (2)"
            className={[
              'flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-extrabold transition',
              buildMode === 'settlement'
                ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg -translate-y-0.5 cursor-pointer'
                : canSettlement
                  ? 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white cursor-pointer hover:-translate-y-0.5'
                  : 'bg-slate-900 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed',
            ].join(' ')}
          >
            <PieceIcon type="settlement" color={myColor} size={18} />
            <span className="hidden xl:inline">Settlement</span>
            <span className="text-[10px] opacity-80 tabular-nums">
              ({me?.piecesRemaining.settlements ?? 0})
            </span>
          </button>
        </div>

        {/* City */}
        <div className="relative group">
          <BuildCostTooltip item="city" />
          <button
            type="button"
            disabled={!canCity}
            onClick={() => setBuildMode(buildMode === 'city' ? 'none' : 'city')}
            title="Upgrade to City (3)"
            className={[
              'flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-extrabold transition',
              buildMode === 'city'
                ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg -translate-y-0.5 cursor-pointer'
                : canCity
                  ? 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white cursor-pointer hover:-translate-y-0.5'
                  : 'bg-slate-900 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed',
            ].join(' ')}
          >
            <PieceIcon type="city" color={myColor} size={18} />
            <span className="hidden xl:inline">City</span>
            <span className="text-[10px] opacity-80 tabular-nums">
              ({me?.piecesRemaining.cities ?? 0})
            </span>
          </button>
        </div>

        {/* Buy Dev Card */}
        <div className="relative group">
          <BuildCostTooltip item="devCard" />
          <button
            type="button"
            disabled={!canBuyDev}
            onClick={buyDevCard}
            title="Buy Development Card (4)"
            className={[
              'flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-extrabold transition',
              canBuyDev
                ? 'bg-indigo-600/30 hover:bg-indigo-500/40 border-indigo-400/60 text-indigo-100 cursor-pointer hover:-translate-y-0.5'
                : 'bg-slate-900 border-slate-800 text-slate-500 opacity-50 cursor-not-allowed',
            ].join(' ')}
          >
            <Sparkles className="w-4 h-4 text-indigo-300" />
            <span className="hidden xl:inline">Dev Card</span>
            <span className="text-[10px] opacity-80 tabular-nums">({devDeckCount})</span>
          </button>
        </div>
      </div>

      {/* Far Right: Cancel Build Mode + Roll Dice / End Turn */}
      <div className="flex items-center gap-2 shrink-0">
        {buildMode !== 'none' && (
          <button
            type="button"
            onClick={() => setBuildMode('none')}
            className="flex items-center gap-1 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/50 px-2.5 py-2 text-xs font-extrabold text-rose-200 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>
        )}

        {canRoll && (
          <button
            type="button"
            onClick={rollDice}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 border border-amber-200 px-4 py-2.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 transition cursor-pointer active:scale-95 animate-pulse-ring"
          >
            <Dices className="w-4 h-4" />
            <span>ROLL DICE</span>
          </button>
        )}

        {!canRoll && (
          <button
            type="button"
            disabled={!canEndTurn}
            onClick={endTurn}
            className={[
              'flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-black transition',
              canEndTurn
                ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 border-emerald-300 text-slate-950 shadow-lg shadow-emerald-500/20 cursor-pointer active:scale-95'
                : 'bg-slate-900 border-slate-800 text-slate-500 opacity-55 cursor-not-allowed',
            ].join(' ')}
          >
            <Check className="w-4 h-4" />
            <span>END TURN</span>
          </button>
        )}
      </div>
    </footer>
  );
};
