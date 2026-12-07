import { useEffect, useState } from 'react';
import { Clock, Dices } from 'lucide-react';
import { PLAYER_COLOR_HEX, type ClientGameState } from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { DiceDisplay } from './DiceDisplay';

function getPhasePrompt(gameState: ClientGameState, myPlayerId: string | null, buildMode: string | null): {
  text: string;
  highlight: 'myTurn' | 'action' | 'waiting' | 'gameover';
} {
  const { phase, activePlayerId, players, roadBuildingRemaining } = gameState;
  const isMyTurn = activePlayerId === myPlayerId;
  const activePlayer = players.find((p) => p.id === activePlayerId);
  const me = players.find((p) => p.id === myPlayerId);

  if (phase === 'GAME_OVER') {
    const winner = players.find((p) => p.id === gameState.winnerId);
    return {
      text: winner ? `${winner.name} Wins!` : 'Game Over!',
      highlight: 'gameover',
    };
  }

  if (phase === 'DISCARD') {
    if (me && me.mustDiscardCount > 0 && !me.hasDiscarded) {
      return {
        text: `Discard ${me.mustDiscardCount} Card${me.mustDiscardCount === 1 ? '' : 's'}`,
        highlight: 'action',
      };
    }
    const waitingCount = players.filter((p) => p.mustDiscardCount > 0 && !p.hasDiscarded).length;
    return {
      text: `Waiting for ${waitingCount} player${waitingCount === 1 ? '' : 's'} to discard...`,
      highlight: 'waiting',
    };
  }

  if (!isMyTurn) {
    return {
      text: {
        SETUP_SETTLEMENT_1: 'Placing a settlement',
        SETUP_SETTLEMENT_2: 'Placing a settlement',
        SETUP_ROAD_1: 'Placing a road',
        SETUP_ROAD_2: 'Placing a road',
        PRE_ROLL: activePlayer?.isBot ? 'Ready to roll' : 'Auto-roll pending',
        MOVE_ROBBER: 'Moving the robber',
        STEAL: 'Choosing a player to steal from',
        MAIN: 'Building or trading',
        ROAD_BUILDING: 'Placing roads',
        YEAR_OF_PLENTY: 'Choosing resources',
        MONOPOLY: 'Choosing a resource',
      }[phase] ?? `Waiting for ${activePlayer?.name ?? 'player'}`,
      highlight: 'waiting',
    };
  }

  switch (phase) {
    case 'SETUP_SETTLEMENT_1':
      return { text: 'Place your first settlement', highlight: 'myTurn' };
    case 'SETUP_ROAD_1':
      return { text: 'Place an adjoining road', highlight: 'myTurn' };
    case 'SETUP_SETTLEMENT_2':
      return { text: 'Place your second settlement', highlight: 'myTurn' };
    case 'SETUP_ROAD_2':
      return { text: 'Place an adjoining road', highlight: 'myTurn' };
    case 'PRE_ROLL':
      return { text: 'Roll now or wait for auto-roll', highlight: 'myTurn' };
    case 'MOVE_ROBBER':
      return { text: 'Choose a tile for the robber', highlight: 'action' };
    case 'STEAL':
      return { text: 'Choose a player to steal from', highlight: 'action' };
    case 'MAIN':
      return {
        text: buildMode === 'road' ? 'Choose a road edge'
          : buildMode === 'settlement' ? 'Choose an intersection'
          : buildMode === 'city' ? 'Choose a settlement to upgrade'
          : gameState.legalActions.legalRoadEdgeIds.length || gameState.legalActions.legalSettlementVertexIds.length || gameState.legalActions.legalCityVertexIds.length
            ? 'Build on the map, trade or end your turn'
            : 'Trade or end your turn',
        highlight: 'myTurn',
      };
    case 'ROAD_BUILDING':
      return {
        text: `Road Building — Place ${roadBuildingRemaining} Road${roadBuildingRemaining === 1 ? '' : 's'}`,
        highlight: 'action',
      };
    case 'YEAR_OF_PLENTY':
      return { text: 'Year of Plenty — Pick 2 Resources', highlight: 'action' };
    case 'MONOPOLY':
      return { text: 'Monopoly — Pick a Resource', highlight: 'action' };
    default:
      return { text: 'Your Turn', highlight: 'myTurn' };
  }
}

export function TurnStatus() {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const buildMode = useGameStore((s) => s.buildMode);
  const rollDice = useGameStore((s) => s.rollDice);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    const deadline = gameState?.turnDeadline ?? null;
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }

    const update = () => {
      const diff = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(diff);
    };

    update();
    const interval = window.setInterval(update, 500);
    return () => window.clearInterval(interval);
  }, [gameState?.turnDeadline]);

  if (!gameState) return null;

  const active = gameState.players.find((player) => player.id === gameState.activePlayerId);
  const isMyTurn = gameState.phase !== 'GAME_OVER' && active?.id === myPlayerId;
  const canRoll = isMyTurn && gameState.legalActions.canRoll;
  const prompt = getPhasePrompt(gameState, myPlayerId, buildMode);
  const clock = secondsLeft === null ? null
    : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <div className="game-turn-status" data-local={isMyTurn} data-attention={prompt.highlight === 'action'}>
      <div className="game-turn-copy">
        <strong>
          <span className="game-turn-color" style={{ background: active ? PLAYER_COLOR_HEX[active.color].fill : undefined }} />
          {gameState.phase === 'GAME_OVER' ? 'Match finished' : active?.id === myPlayerId ? 'Your turn' : `${active?.name ?? 'Player'}’s turn`}
        </strong>
        <span>{canRoll && secondsLeft !== null ? `Auto-roll in ${secondsLeft}s` : prompt.text}</span>
      </div>
      {canRoll
        ? <button type="button" className="game-roll-button" onClick={rollDice}><Dices size={24} aria-hidden="true" /> Roll dice</button>
        : <DiceDisplay />}
      {!canRoll && clock !== null && (
        <span className="game-clock" data-urgent={secondsLeft! <= 10} aria-label={`${secondsLeft} seconds remaining`}>
          <Clock size={14} aria-hidden="true" /> {clock}
        </span>
      )}
    </div>
  );
}
