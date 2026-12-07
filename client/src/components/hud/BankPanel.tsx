import { RESOURCE_META, RESOURCES, type ResourceType } from '@catanible/shared';
import { Landmark } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DevCardIcon, ResourceIcon } from '../icons/ResourceIcons';

export function BankPanel({ onTrade }: { onTrade: (receive?: ResourceType) => void }) {
  const gameState = useGameStore((state) => state.gameState);
  if (!gameState) return null;

  const { bank, devDeckCount, settings, legalActions } = gameState;
  const cards = [
    ...RESOURCES.map((resource) => ({
      id: resource,
      label: RESOURCE_META[resource].label,
      count: bank[resource],
      icon: <ResourceIcon type={resource} size={28} />,
    })),
    { id: 'development' as const, label: 'Development cards', count: devDeckCount, icon: <DevCardIcon type="roadBuilding" size={25} /> },
  ];

  return (
    <section className="game-bank" aria-label="Bank">
      <button type="button" className="game-bank-label" disabled={!legalActions.canTrade}
        aria-label="Trade with the bank" title="Trade with the bank" onClick={() => onTrade()}>
        <Landmark size={23} aria-hidden="true" /><span>Bank</span>
      </button>
      <ul className="game-bank-stock">
        {cards.map(({ id, label, count, icon }) => {
          const description = `${label}: ${settings.hideBankCards ? 'count hidden' : count}`;
          const face = <>{icon}<span aria-hidden="true">{settings.hideBankCards ? '?' : count}</span></>;
          return (
            <li key={id} className="game-bank-card" data-resource={id} aria-label={description} title={description}>
              {id !== 'development' && legalActions.canTrade && count > 0
                ? <button type="button" className="game-bank-hit" onClick={() => onTrade(id)}
                    aria-label={`Request ${label} from the bank`} title={`Request ${label} from the bank`}>{face}</button>
                : face}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
