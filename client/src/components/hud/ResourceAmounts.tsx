import { RESOURCE_META, RESOURCES, type ResourceMap } from '@catanible/shared';
import { ResourceIcon } from '../icons/ResourceIcons';

export function ResourceAmounts({ resources, size = 'log' }: {
  resources: Partial<ResourceMap>;
  size?: 'log' | 'offer';
}) {
  return (
    <span className="game-resource-amounts" data-size={size}>
      {RESOURCES.map((resource) => {
        const count = resources[resource] ?? 0;
        if (count <= 0) return null;
        const { label, bg, border } = RESOURCE_META[resource];
        return (
          <span key={resource} className="game-resource-amount" style={{ backgroundColor: bg, borderColor: border }}
            role="img" aria-label={`${count} ${label}`} title={`${count} ${label}`}>
            <ResourceIcon type={resource} size={size === 'offer' ? 34 : 24} />
            <strong>{count}</strong>
            {size === 'offer' && <small>{label}</small>}
          </span>
        );
      })}
    </span>
  );
}
