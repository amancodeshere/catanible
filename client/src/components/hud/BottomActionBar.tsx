import { useState } from 'react';
import {
  BUILD_COSTS,
  DEV_CARD_META,
  RESOURCES,
  RESOURCE_META,
  type DevCardInstance,
  type DevCardType,
  type ResourceMap,
  type ResourceType,
} from '@catanible/shared';
import { ArrowLeftRight, Dices, Hourglass, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DevCardIcon, PieceIcon, ResourceCard, ResourceIcon } from '../icons/ResourceIcons';
import { TurnStatus } from './TurnStatus';

type BuildCostItem = keyof typeof BUILD_COSTS;

const BUILD_TOOLS = [
  { item: 'devCard', label: 'Dev card', action: 'Buy development card', shortcut: 4 },
  { item: 'road', label: 'Road', action: 'Build road', shortcut: 1 },
  { item: 'settlement', label: 'Settlement', action: 'Build settlement', shortcut: 2 },
  { item: 'city', label: 'City', action: 'Upgrade to city', shortcut: 3 },
] as const;

const DEV_CARD_ORDER: DevCardType[] = [
  'knight',
  'roadBuilding',
  'yearOfPlenty',
  'monopoly',
  'victoryPoint',
];

export function BottomActionBar({ rollId, onTradeCard }: {
  rollId?: string;
  onTradeCard: (resource: ResourceType) => void;
}) {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const buildMode = useGameStore((s) => s.buildMode);
  const setBuildMode = useGameStore((s) => s.setBuildMode);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const trading = useGameStore((s) => s.activeModal === 'trade');
  const rollDice = useGameStore((s) => s.rollDice);
  const endTurn = useGameStore((s) => s.endTurn);
  const buyDevCard = useGameStore((s) => s.buyDevCard);
  const playDevCard = useGameStore((s) => s.playDevCard);

  const [inspectedItem, setInspectedItem] = useState<BuildCostItem | null>(null);

  if (!gameState) return null;

  const me = gameState.players.find((p) => p.id === myPlayerId);
  const myColor = me?.color ?? 'red';
  const isMyTurn = gameState.activePlayerId === myPlayerId;
  const { phase, legalActions, myResources, myDevCards, devDeckCount } = gameState;

  const heldResources = RESOURCES.filter((resource) => myResources[resource] > 0);
  const totalResources = heldResources.reduce((sum, r) => sum + (myResources[r] ?? 0), 0);
  const playableSet = new Set(legalActions.playableDevCardIds);

  // Group dev cards by type
  const devCardsByType = new Map<DevCardType, DevCardInstance[]>();
  for (const card of myDevCards) {
    const arr = devCardsByType.get(card.type) ?? [];
    arr.push(card);
    devCardsByType.set(card.type, arr);
  }

  const canTrade = isMyTurn && legalActions.canTrade;
  const canRoll = isMyTurn && phase === 'PRE_ROLL' && legalActions.canRoll;
  const canEndTurn = isMyTurn && phase === 'MAIN' && legalActions.canEndTurn;
  const pieces = me?.piecesRemaining;
  const stock = {
    road: pieces?.roads ?? 0,
    settlement: pieces?.settlements ?? 0,
    city: pieces?.cities ?? 0,
    devCard: gameState.settings.hideBankCards ? null : devDeckCount,
  };
  const hasSite = {
    road: legalActions.legalRoadEdgeIds.length > 0,
    settlement: legalActions.legalSettlementVertexIds.length > 0,
    city: legalActions.legalCityVertexIds.length > 0,
    devCard: legalActions.canBuyDevCard,
  };
  function buildHint(item: BuildCostItem) {
    if (!isMyTurn || phase !== 'MAIN') return 'Available after rolling on your turn';
    const missing = RESOURCES.filter((res) => BUILD_COSTS[item][res] > myResources[res])
      .map((res) => `${BUILD_COSTS[item][res] - myResources[res]} ${RESOURCE_META[res].label.toLowerCase()}`);
    if (stock[item] === 0) return item === 'devCard' ? 'The deck is empty' : 'No pieces left';
    if (missing.length) return `Need ${missing.join(', ')}`;
    if (!hasSite[item]) return item === 'devCard' ? 'No card available' : 'No legal placement';
    return null;
  }

  const costItem = inspectedItem ?? buildMode;
  const isBuilding = buildMode !== 'none';
  const turnLabel = isBuilding ? 'Cancel build' : canRoll ? 'Roll dice' : 'End turn';
  const TurnIcon = isBuilding ? X : canRoll ? Dices : Hourglass;

  return (
    <footer className="game-dock">
      <div className="game-hand" data-trading={trading} role="group" aria-label={`Your hand, ${totalResources} resources`}>
        {heldResources.length === 0 ? <span className="game-empty-hand">No resource cards</span> : (
          <div className="game-resource-row">
            {heldResources.map((res) => {
              const gain = gameState.lastRollEvents.reduce((sum, event) =>
                event.playerId === myPlayerId && event.resource === res ? sum + event.amount : sum, 0);
              return (
                <div className="game-resource-slot" data-stack={Math.min(myResources[res], 3)} key={res}>
                  <ResourceCard
                    type={res}
                    count={myResources[res]}
                    size="md"
                    onClick={canTrade || trading ? () => onTradeCard(res) : undefined}
                    buttonLabel={`${trading ? 'Offer' : 'Trade'} ${RESOURCE_META[res].label} (${myResources[res]} in hand)`}
                  />
                  {gain > 0 && <span key={rollId} className="game-resource-gain" aria-hidden="true">+{gain}</span>}
                </div>
              );
            })}
          </div>
        )}
      {/* Center-Left: My Development Cards */}
      <div className="game-dev-cards flex items-center gap-1.5">
        {myDevCards.length > 0 && (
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
                  aria-label={`${meta.label} (${cards.length})`}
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

      </div>

      <div className="game-controls" inert={trading}>
        <TurnStatus />
        <div className="game-action-row" role="group" aria-label="Turn actions">
            <button type="button" className="game-tool" disabled={!canTrade}
              title="Trade with the bank, harbors or players (T)"
              onClick={() => { setInspectedItem(null); setBuildMode('none'); setActiveModal('trade'); }}>
              <ArrowLeftRight size={42} aria-hidden="true" />
              <span>Trade</span>
            </button>
            {BUILD_TOOLS.map(({ item, label, action, shortcut }) => {
              const hint = buildHint(item);
              return (
                <button key={item} type="button" className="game-tool"
                  data-unavailable={Boolean(hint)}
                  aria-pressed={item !== 'devCard' ? buildMode === item : undefined}
                  aria-label={action}
                  aria-describedby={costItem === item ? 'game-build-cost' : undefined}
                  title={`${action} (${shortcut})`}
                  onMouseEnter={() => setInspectedItem(item)}
                  onMouseLeave={() => setInspectedItem(null)}
                  onFocus={() => setInspectedItem(item)}
                  onBlur={() => setInspectedItem(null)}
                  onClick={() => {
                    if (hint) {
                      setInspectedItem(item);
                      return;
                    }
                    if (item === 'devCard') buyDevCard();
                    else setBuildMode(buildMode === item ? 'none' : item);
                  }}>
                  {item === 'devCard' ? (
                    <span className="game-dev-deck"><DevCardIcon type="roadBuilding" size={31} /></span>
                  ) : <PieceIcon type={item} color={myColor} size={44} />}
                  <span>{item === 'settlement' ? 'Settle' : label}</span>
                  {stock[item] !== null && <small title="Remaining stock">{stock[item]}</small>}
                </button>
              );
            })}
          <button
            type="button"
            className="game-tool"
            data-primary
            data-cancel={isBuilding}
            disabled={!isBuilding && !canRoll && !canEndTurn}
            onClick={() => {
              setInspectedItem(null);
              if (isBuilding) setBuildMode('none');
              else if (canRoll) rollDice();
              else if (canEndTurn) endTurn();
            }}
          >
            <TurnIcon size={41} aria-hidden="true" />
            <span>{turnLabel}</span>
          </button>
        </div>
        {costItem && costItem !== 'none' && (
          <div className="game-build-cost" id="game-build-cost" role="status">
            <strong>{BUILD_TOOLS.find(({ item }) => item === costItem)?.label}</strong>
            <div className="game-cost-resources">
              {RESOURCES.filter((res) => BUILD_COSTS[costItem][res] > 0).map((res) => (
                <span key={res} title={RESOURCE_META[res].label} aria-label={`${BUILD_COSTS[costItem][res]} ${RESOURCE_META[res].label}`}>
                  <ResourceIcon type={res} size={19} /> {BUILD_COSTS[costItem][res]}
                </span>
              ))}
            </div>
            <span>{buildHint(costItem) ?? (buildMode === costItem ? 'Choose a highlighted location' : 'Ready to build')}</span>
            <button type="button" aria-label="Hide build cost" onClick={() => setInspectedItem(null)}><X size={16} /></button>
          </div>
        )}
      </div>
    </footer>
  );
}
