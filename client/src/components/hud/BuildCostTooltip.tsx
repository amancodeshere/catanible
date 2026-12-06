import React from 'react';
import { BUILD_COSTS, RESOURCE_META, RESOURCES } from '@catanible/shared';
import { ResourceIcon } from '../icons/ResourceIcons';

export type BuildCostItem = keyof typeof BUILD_COSTS;

const ITEM_LABELS: Record<BuildCostItem, string> = {
  road: 'Road',
  settlement: 'Settlement',
  city: 'City',
  devCard: 'Dev Card',
};

interface BuildCostTooltipProps {
  item: BuildCostItem;
  className?: string;
}

export const BuildCostTooltip: React.FC<BuildCostTooltipProps> = ({ item, className = '' }) => {
  const cost = BUILD_COSTS[item];
  const entries = RESOURCES.filter((r) => cost[r] > 0);

  return (
    <div
      role="tooltip"
      className={[
        'pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 z-40',
        'rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-700/80 shadow-xl px-3 py-2',
        'whitespace-nowrap opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150',
        className,
      ].join(' ')}
    >
      <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300 mb-1 text-center">
        {ITEM_LABELS[item]} Cost
      </div>
      <div className="flex items-center justify-center gap-2">
        {entries.map((res) => (
          <div
            key={res}
            className="flex items-center gap-1 rounded-lg bg-slate-800/90 border border-slate-700 px-1.5 py-0.5"
            title={RESOURCE_META[res].label}
          >
            <ResourceIcon type={res} size={15} />
            <span className="text-xs font-extrabold text-white">{cost[res]}</span>
          </div>
        ))}
      </div>
      {/* Tooltip arrow */}
      <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px w-2.5 h-2.5 rotate-45 bg-slate-900 border-r border-b border-slate-700/80" />
    </div>
  );
};
