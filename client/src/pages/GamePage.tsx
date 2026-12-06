import React, { useCallback, useEffect } from 'react';
import { BUILD_COSTS, RESOURCES, type ResourceMap } from '@catanible/shared';
import { useGameStore } from '../store/gameStore';
import { HexBoard } from '../components/board/HexBoard';
import { TopBar } from '../components/hud/TopBar';
import { PlayerCardsPanel } from '../components/hud/PlayerCardsPanel';
import { ActiveTradesStrip } from '../components/hud/ActiveTradesStrip';
import { GameLogChat } from '../components/hud/GameLogChat';
import { DiceDisplay } from '../components/hud/DiceDisplay';
import { BottomActionBar } from '../components/hud/BottomActionBar';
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

  const isMyTurn = Boolean(gameState && gameState.activePlayerId === myPlayerId);

  const handleClickVertex = useCallback(
    (vertexId: string) => {
      if (!gameState || !isMyTurn) return;
      const { phase } = gameState;
      if (phase === 'SETUP_SETTLEMENT_1' || phase === 'SETUP_SETTLEMENT_2') {
        placeSettlement(vertexId);
      } else if (phase === 'MAIN' && buildMode === 'settlement') {
        buildSettlement(vertexId);
        setBuildMode('none');
      } else if (phase === 'MAIN' && buildMode === 'city') {
        upgradeCity(vertexId);
        setBuildMode('none');
      }
    },
    [gameState, isMyTurn, buildMode, placeSettlement, buildSettlement, upgradeCity, setBuildMode]
  );

  const handleClickEdge = useCallback(
    (edgeId: string) => {
      if (!gameState || !isMyTurn) return;
      const { phase } = gameState;
      if (phase === 'SETUP_ROAD_1' || phase === 'SETUP_ROAD_2') {
        placeRoad(edgeId);
      } else if (phase === 'ROAD_BUILDING') {
        buildRoad(edgeId);
      } else if (phase === 'MAIN' && buildMode === 'road') {
        buildRoad(edgeId);
        setBuildMode('none');
      }
    },
    [gameState, isMyTurn, buildMode, placeRoad, buildRoad, setBuildMode]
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
        }
        return;
      }

      if (activeModal !== 'none') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isMyTurn && phase === 'PRE_ROLL' && legalActions.canRoll) {
          rollDice();
        } else if (isMyTurn && phase === 'MAIN' && legalActions.canEndTurn) {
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
  ]);

  if (!gameState) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-slate-300 font-bold">
        Loading game board...
      </div>
    );
  }

  const me = gameState.players.find((p) => p.id === myPlayerId);
  const showDiscardModal =
    gameState.phase === 'DISCARD' && Boolean(me && me.mustDiscardCount > 0 && !me.hasDiscarded);
  const showStealModal = isMyTurn && gameState.phase === 'STEAL';
  const showYearOfPlentyModal = isMyTurn && gameState.phase === 'YEAR_OF_PLENTY';
  const showMonopolyModal = isMyTurn && gameState.phase === 'MONOPOLY';
  const showGameOverModal = gameState.phase === 'GAME_OVER';

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-950">
      <TopBar />

      <div className="flex-1 min-h-0 flex">
        {/* Center Board */}
        <main className="flex-1 min-w-0 relative p-2">
          <HexBoard
            board={gameState.board}
            players={gameState.players}
            lastDice={gameState.lastDice}
            lastRollEvents={gameState.lastRollEvents}
            legalActions={gameState.legalActions}
            buildMode={buildMode}
            phase={gameState.phase}
            isMyTurn={isMyTurn}
            onClickVertex={handleClickVertex}
            onClickEdge={handleClickEdge}
            onClickHex={handleClickHex}
          />

          {/* Floating Dice Widget */}
          <div className="absolute bottom-5 right-5 z-10">
            <DiceDisplay />
          </div>
        </main>

        {/* Right Sidebar */}
        <aside className="w-[330px] xl:w-[350px] shrink-0 flex flex-col gap-2 p-2 pl-0 bg-slate-950">
          <PlayerCardsPanel />
          <ActiveTradesStrip />
          <GameLogChat />
        </aside>
      </div>

      <BottomActionBar />

      {/* Conditional Phase Modals */}
      {showDiscardModal && <DiscardModal />}
      {showStealModal && <StealModal />}
      {showYearOfPlentyModal && <YearOfPlentyModal />}
      {showMonopolyModal && <MonopolyModal />}
      {showGameOverModal && <GameOverModal />}
    </div>
  );
};
