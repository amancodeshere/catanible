import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelRight, X } from 'lucide-react';
import { BUILD_COSTS, RESOURCES, type ClientGameState, type ResourceMap, type ResourceType } from '@catanible/shared';
import { useGameStore } from '../store/gameStore';
import { HexBoard } from '../components/board/HexBoard';
import { TopBar } from '../components/hud/TopBar';
import { PlayerCardsPanel } from '../components/hud/PlayerCardsPanel';
import { BankPanel } from '../components/hud/BankPanel';
import { GameLogChat } from '../components/hud/GameLogChat';
import { BottomActionBar } from '../components/hud/BottomActionBar';
import { BoardNotice } from '../components/hud/BoardNotice';
import { TradeOffers } from '../components/hud/TradeOffers';
import { tradePriority } from '../matchFeedback';
import { TradeModal } from '../components/modals/TradeModal';
import { DiscardModal } from '../components/modals/DiscardModal';
import { StealModal } from '../components/modals/StealModal';
import { YearOfPlentyModal } from '../components/modals/YearOfPlentyModal';
import { MonopolyModal } from '../components/modals/MonopolyModal';
import { GameOverModal } from '../components/modals/GameOverModal';

function canAfford(resources: ResourceMap, cost: ResourceMap): boolean {
  return RESOURCES.every((r) => resources[r] >= cost[r]);
}

export const GamePage: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const buildMode = useGameStore((s) => s.buildMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const setBuildMode = useGameStore((s) => s.setBuildMode);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const placeSettlement = useGameStore((s) => s.placeSettlement);
  const placeRoad = useGameStore((s) => s.placeRoad);
  const rollDice = useGameStore((s) => s.rollDice);
  const moveRobber = useGameStore((s) => s.moveRobber);
  const buildRoad = useGameStore((s) => s.buildRoad);
  const buildSettlement = useGameStore((s) => s.buildSettlement);
  const upgradeCity = useGameStore((s) => s.upgradeCity);
  const buyDevCard = useGameStore((s) => s.buyDevCard);
  const endTurn = useGameStore((s) => s.endTurn);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [handPick, setHandPick] = useState<{ resource: ResourceType } | null>(null);
  const [bankStart, setBankStart] = useState<{ receive?: ResourceType } | null>(null);
  const [tradeView, setTradeView] = useState<{ listKey: string; selectedId: string | null } | null>(null);
  const sidebarToggle = useRef<HTMLButtonElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const isMyTurn = Boolean(gameState && gameState.activePlayerId === myPlayerId);

  useEffect(() => {
    if (activeModal !== 'trade') {
      setBankStart(null);
      setHandPick(null);
    }
  }, [activeModal]);

  const handleClickVertex = useCallback(
    (vertexId: string) => {
      if (!gameState || !isMyTurn) return;
      const { phase } = gameState;
      if (phase === 'SETUP_SETTLEMENT_1' || phase === 'SETUP_SETTLEMENT_2') {
        placeSettlement(vertexId);
      } else if (phase === 'MAIN') {
        const { legalCityVertexIds, legalSettlementVertexIds } = gameState.legalActions;
        if ((buildMode === 'none' || buildMode === 'city') && legalCityVertexIds.includes(vertexId)) {
          upgradeCity(vertexId);
        } else if ((buildMode === 'none' || buildMode === 'settlement') && legalSettlementVertexIds.includes(vertexId)) {
          buildSettlement(vertexId);
        }
      }
    },
    [gameState, isMyTurn, buildMode, placeSettlement, buildSettlement, upgradeCity]
  );

  const handleClickEdge = useCallback(
    (edgeId: string) => {
      if (!gameState || !isMyTurn) return;
      const { phase } = gameState;
      if (phase === 'SETUP_ROAD_1' || phase === 'SETUP_ROAD_2') {
        placeRoad(edgeId);
      } else if (phase === 'ROAD_BUILDING') {
        buildRoad(edgeId);
      } else if (
        phase === 'MAIN' && (buildMode === 'none' || buildMode === 'road') &&
        gameState.legalActions.legalRoadEdgeIds.includes(edgeId)
      ) {
        buildRoad(edgeId);
      }
    },
    [gameState, isMyTurn, buildMode, placeRoad, buildRoad]
  );

  const handleClickHex = useCallback(
    (hexId: string) => {
      if (!gameState || !isMyTurn) return;
      if (gameState.phase === 'MOVE_ROBBER') {
        moveRobber(hexId);
      }
    },
    [gameState, isMyTurn, moveRobber]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!gameState) return;
      const { phase, legalActions, myResources } = gameState;
      const me = gameState.players.find((p) => p.id === myPlayerId);

      if (e.key === 'Escape') {
        if (buildMode !== 'none') {
          setBuildMode('none');
        } else if (activeModal !== 'none') {
          setActiveModal('none');
        } else if (sidebarOpen) {
          setSidebarOpen(false);
          sidebarToggle.current?.focus();
        }
        return;
      }

      if (activeModal !== 'none') return;

      if (e.code === 'Space' && !target?.closest('button, a, [role="button"], .game-feed-scroll')) {
        e.preventDefault();
        if (e.repeat) return;
        if (isMyTurn && phase === 'PRE_ROLL' && legalActions.canRoll) {
          rollDice();
        } else if (isMyTurn && phase === 'MAIN' && buildMode === 'none' && legalActions.canEndTurn) {
          endTurn();
        }
        return;
      }

      if (!isMyTurn) return;

      if (e.key === '1' && phase === 'MAIN') {
        const canRoad =
          canAfford(myResources, BUILD_COSTS.road) &&
          legalActions.legalRoadEdgeIds.length > 0 &&
          (me?.piecesRemaining.roads ?? 0) > 0;
        if (canRoad) {
          setBuildMode(buildMode === 'road' ? 'none' : 'road');
        }
      } else if (e.key === '2' && phase === 'MAIN') {
        const canSettlement =
          canAfford(myResources, BUILD_COSTS.settlement) &&
          legalActions.legalSettlementVertexIds.length > 0 &&
          (me?.piecesRemaining.settlements ?? 0) > 0;
        if (canSettlement) {
          setBuildMode(buildMode === 'settlement' ? 'none' : 'settlement');
        }
      } else if (e.key === '3' && phase === 'MAIN') {
        const canCity =
          canAfford(myResources, BUILD_COSTS.city) &&
          legalActions.legalCityVertexIds.length > 0 &&
          (me?.piecesRemaining.cities ?? 0) > 0;
        if (canCity) {
          setBuildMode(buildMode === 'city' ? 'none' : 'city');
        }
      } else if (e.key === '4' && legalActions.canBuyDevCard) {
        buyDevCard();
      } else if ((e.key === 't' || e.key === 'T') && legalActions.canTrade) {
        setBuildMode('none');
        setActiveModal('trade');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    myPlayerId,
    isMyTurn,
    buildMode,
    activeModal,
    setBuildMode,
    setActiveModal,
    rollDice,
    endTurn,
    buyDevCard,
    sidebarOpen,
  ]);

  if (!gameState) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-slate-300 font-bold">
        Loading game board...
      </div>
    );
  }

  const me = gameState.players.find((p) => p.id === myPlayerId);
  const lastRoll = gameState.lastDice ? [...gameState.logs].reverse().find((entry) => entry.type === 'roll') : undefined;
  const rollId = lastRoll?.id;
  const priorityForMe = (offer: ClientGameState['activeTrades'][number]) => myPlayerId ? tradePriority(offer, myPlayerId) : 0;
  const visibleTrades = gameState.phase === 'MAIN' ? gameState.activeTrades
    .filter((trade) => trade.status === 'open' || trade.declinedOnTurn === gameState.turnNumber)
    .sort((left, right) => priorityForMe(right) - priorityForMe(left) ||
      Number(right.status === 'open') - Number(left.status === 'open') || right.createdAt - left.createdAt) : [];
  const firstOffer = visibleTrades[0];
  const offerListKey = firstOffer ? `${gameState.gameId}:${firstOffer.id}:${priorityForMe(firstOffer)}` : '';
  const currentTradeView = tradeView?.listKey === offerListKey ? tradeView : null;
  const selectedOffer = currentTradeView?.selectedId === null ? null
    : visibleTrades.find(({ id }) => id === currentTradeView?.selectedId) ?? firstOffer ?? null;
  const tradePrompt = firstOffer && priorityForMe(firstOffer) >= 2
    ? priorityForMe(firstOffer) === 3 ? 'A player accepted your trade. Confirm to complete it.'
      : `Trade offer from ${gameState.players.find(({ id }) => id === firstOffer.fromPlayerId)?.name ?? 'a player'}.`
    : '';
  const showDiscardModal =
    gameState.phase === 'DISCARD' && Boolean(me && me.mustDiscardCount > 0 && !me.hasDiscarded);
  const showStealModal = isMyTurn && gameState.phase === 'STEAL';
  const showYearOfPlentyModal = isMyTurn && gameState.phase === 'YEAR_OF_PLENTY';
  const showMonopolyModal = isMyTurn && gameState.phase === 'MONOPOLY';
  const showGameOverModal = gameState.phase === 'GAME_OVER';

  return (
    <div className="game-shell">
      <TopBar />

      <div className="game-table">
        <main className="game-board" aria-label="Game board">
          <HexBoard
            board={gameState.board}
            players={gameState.players}
            lastDice={gameState.lastDice}
            rollId={rollId}
            lastRollEvents={gameState.lastRollEvents}
            legalActions={gameState.legalActions}
            buildMode={buildMode}
            phase={gameState.phase}
            isMyTurn={isMyTurn}
            playerColor={me?.color ?? 'red'}
            onClickVertex={handleClickVertex}
            onClickEdge={handleClickEdge}
            onClickHex={handleClickHex}
          />
          <BoardNotice game={gameState} lastRoll={lastRoll} />
          <span className="sr-only" role="status" aria-atomic="true">{tradePrompt}</span>
          {activeModal === 'none' && (
            <TradeOffers offers={visibleTrades} selected={selectedOffer}
              onSelect={(id) => setTradeView({ listKey: offerListKey, selectedId: id })}
              onClose={() => setTradeView({ listKey: offerListKey, selectedId: null })} />
          )}

          <button ref={sidebarToggle} type="button" className="game-sidebar-toggle"
            aria-expanded={sidebarOpen} aria-controls="game-sidebar"
            onClick={() => setSidebarOpen((open) => !open)}>
            {sidebarOpen ? <X size={17} /> : <PanelRight size={17} />}
            {sidebarOpen ? 'Close' : 'Players & log'}
            {!sidebarOpen && visibleTrades.length > 0 && (
              <span className="game-trade-count" aria-label={`${visibleTrades.length} trade offers`}>{visibleTrades.length}</span>
            )}
          </button>
        </main>

        <aside id="game-sidebar" className="game-sidebar" data-open={sidebarOpen} aria-label="Players and activity">
          <GameLogChat sidebarOpen={sidebarOpen} tradeCount={visibleTrades.length}
            onShowTrades={() => { setTradeView(null); setSidebarOpen(false); }} />
          <BankPanel onTrade={(receive) => {
            setSidebarOpen(false);
            setBuildMode('none');
            setBankStart({ receive });
            setActiveModal('trade');
          }} />
          <PlayerCardsPanel />
        </aside>
      </div>

      <BottomActionBar rollId={rollId} handRef={handRef} onTradeCard={(resource) => {
        if (activeModal !== 'trade') {
          setBuildMode('none');
          setActiveModal('trade');
        }
        setHandPick({ resource });
      }} />
      {activeModal === 'trade' && <TradeModal handRef={handRef} handPick={handPick} bankStart={bankStart} onHandPickConsumed={() => setHandPick(null)} />}

      {/* Conditional Phase Modals */}
      {showDiscardModal && <DiscardModal />}
      {showStealModal && <StealModal />}
      {showYearOfPlentyModal && <YearOfPlentyModal />}
      {showMonopolyModal && <MonopolyModal />}
      {showGameOverModal && <GameOverModal />}
    </div>
  );
};
