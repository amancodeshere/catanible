import { RESOURCE_META, RESOURCES } from '@catanible/shared';
import { Landmark } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DevCardIcon, ResourceIcon } from '../icons/ResourceIcons';

export function BankPanel() {
  const gameState = useGameStore((state) => state.gameState);
  if (!gameState) return null;

  const { bank, devDeckCount, settings } = gameState;
  const cards = [
    ...RESOURCES.map((resource) => ({
      id: resource,
      label: RESOURCE_META[resource].label,
      count: bank[resource],
      icon: <ResourceIcon type={resource} size={28} />,
    })),
    { id: 'development', label: 'Development cards', count: devDeckCount, icon: <DevCardIcon type="roadBuilding" size={25} /> },
  ];

  return (
    <section className="game-bank" aria-label="Bank">
      <div className="game-bank-label"><Landmark size={23} aria-hidden="true" /><span>Bank</span></div>
      <ul className="game-bank-stock">
        {cards.map(({ id, label, count, icon }) => {
          const description = `${label}: ${settings.hideBankCards ? 'count hidden' : count}`;
          return (
            <li key={id} className="game-bank-card" data-resource={id} aria-label={description} title={description}>
              {icon}
              <span aria-hidden="true">{settings.hideBankCards ? '?' : count}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
