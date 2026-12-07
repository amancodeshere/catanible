import { Dices } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DiceFace } from '../icons/ResourceIcons';

export function DiceDisplay() {
  const dice = useGameStore((s) => s.gameState?.lastDice);
  const turn = useGameStore((s) => s.gameState?.turnNumber);

  if (!dice) {
    return <span className="game-dice-idle" title="No roll yet"><Dices size={25} aria-label="No roll yet" /></span>;
  }

  const [first, second] = dice;
  const total = first + second;
  return (
    <div className="game-dice-result" key={`${turn}-${first}-${second}`} role="img" aria-label={`Rolled ${total} (${first} and ${second})`}>
      <DiceFace value={first} size={28} />
      <DiceFace value={second} size={28} />
      <strong data-seven={total === 7}>{total}</strong>
    </div>
  );
}
