import { PLAYER_COLOR_HEX } from '@catanible/shared';
import { Layers, Route, WifiOff } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DevCardIcon } from '../icons/ResourceIcons';

export function PlayerCardsPanel() {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);

  if (!gameState) return null;

  return (
    <ul className="game-players" aria-label="Players">
      {gameState.players.map((player) => {
        const palette = PLAYER_COLOR_HEX[player.color];
        const isActive = player.id === gameState.activePlayerId;
        const isMe = player.id === myPlayerId;
        const discarding = gameState.phase === 'DISCARD' && player.mustDiscardCount > 0 && !player.hasDiscarded;
        return (
          <li key={player.id} className="game-player" data-active={isActive} data-local={isMe} aria-current={isActive || undefined}>
            <div className="game-player-info">
              <div className="game-player-name">
                <strong title={player.name}>{player.name}</strong>
                {isMe && <small>You</small>}
                {!player.connected && !player.isBot && <span title="Disconnected"><WifiOff size={13} /></span>}
              </div>
              <div className="game-player-score">
                <div className="game-player-avatar" style={{ borderColor: palette.fill }} aria-hidden="true">{player.avatar}</div>
                <strong>{player.visibleVP} <small>VP</small></strong>
                {isMe && gameState.myHiddenVP > 0 && <small title="Your hidden points">+{gameState.myHiddenVP}</small>}
                {discarding && (
                  <small className="game-player-state" title={`Discarding ${player.mustDiscardCount}`}
                    aria-label={`Discarding ${player.mustDiscardCount} cards`}>−{player.mustDiscardCount}</small>
                )}
              </div>
            </div>
            <div className="game-player-stats">
              <span className="game-player-card" data-kind="resource" title="Resource cards" aria-label={`Resource cards: ${player.resourceCount}`}>
                <Layers size={21} aria-hidden="true" /><strong>{player.resourceCount}</strong>
              </span>
              <span className="game-player-card" data-kind="development" title="Development cards" aria-label={`Development cards: ${player.devCardCount}`}>
                <DevCardIcon type="roadBuilding" size={22} /><strong>{player.devCardCount}</strong>
              </span>
              <span className="game-player-knights" data-award={player.hasLargestArmy} title="Knights played"
                aria-label={`Knights played: ${player.playedKnights}`}>
                <span><DevCardIcon type="knight" size={20} /><b>{player.playedKnights}</b></span>
                <small>Knights</small>
              </span>
              <span data-award={player.hasLongestRoad} title="Longest road length" aria-label={`Longest road length: ${player.longestRoadLength}`}>
                <Route size={21} aria-hidden="true" />{player.longestRoadLength}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
