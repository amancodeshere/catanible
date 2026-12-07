import { useEffect, useRef, useState } from 'react';
import { Flag } from 'lucide-react';
import type { ClientGameState, LogEntry } from '@catanible/shared';
import { localTurnKey } from '../../matchFeedback';
import { DiceFace } from '../icons/ResourceIcons';

type Notice = { id: string; title: string; detail?: string; dice?: [number, number] };

export function BoardNotice({ game, lastRoll }: { game: ClientGameState; lastRoll?: LogEntry }) {
  const previous = useRef<ClientGameState | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), notice.dice ? 2100 : 2700);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    const before = previous.current;
    previous.current = game;
    const sameGame = before?.gameId === game.gameId;
    const turn = localTurnKey(game);
    let next: Notice | null = null;

    if (turn && (!sameGame || turn !== localTurnKey(before))) {
      const detail = game.phase === 'PRE_ROLL' ? 'Roll now or let the dice roll automatically'
        : game.phase.startsWith('SETUP_SETTLEMENT') ? 'Place your settlement on the map'
          : game.phase.startsWith('SETUP_ROAD') ? 'Place a road beside your settlement' : undefined;
      next = { id: turn, title: 'Your turn', detail };
    } else if (sameGame && game.lastDice && game.stats.totalRolls > before.stats.totalRolls) {
      const rollerId = lastRoll?.playerId ?? game.activePlayerId;
      const player = game.players.find(({ id }) => id === rollerId);
      const name = rollerId === game.myPlayerId ? 'You' : player?.name ?? 'Player';
      const total = game.lastDice[0] + game.lastDice[1];
      next = { id: `roll:${game.stats.totalRolls}`, title: `${name} rolled ${total}`, dice: game.lastDice };
    }

    if (next || !sameGame || game.phase === 'GAME_OVER') setNotice(next);
    else if (!turn) setNotice((current) => current?.dice ? current : null);
  }, [game, lastRoll]);

  return (
    <div className="game-board-notice" role="status" aria-atomic="true">
      {notice && (
        <div className="game-board-notice-card" key={notice.id} data-dice={Boolean(notice.dice)}>
          {notice.dice
            ? <span className="game-notice-dice" aria-hidden="true">
                <DiceFace value={notice.dice[0]} size={38} /><DiceFace value={notice.dice[1]} size={38} />
              </span>
            : <Flag size={31} aria-hidden="true" />}
          <span><strong>{notice.title}</strong>{notice.detail && <small>{notice.detail}</small>}</span>
        </div>
      )}
    </div>
  );
}
