import React from 'react';
import {
  PLAYER_COLOR_HEX,
  RESOURCE_META,
  type DevCardType,
  type PlayerColor,
  type ResourceType,
  type TerrainType,
} from '@catanible/shared';
import { TERRAIN_PALETTES, TerrainEmblem } from './TerrainEmblem';

interface IconProps {
  size?: number;
  className?: string;
}

const RESOURCE_TERRAIN: Record<ResourceType, TerrainType> = {
  lumber: 'forest', brick: 'hills', wool: 'pasture', grain: 'fields', ore: 'mountains',
};

export const ResourceIcon: React.FC<IconProps & { type: ResourceType }> = ({ type, size = 20, className }) => {
  const terrain = RESOURCE_TERRAIN[type];
  return (
    <svg width={size} height={size} viewBox="-48 -39 96 78" className={className} aria-hidden="true" fill="none"
      stroke={TERRAIN_PALETTES[terrain].ink} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <TerrainEmblem terrain={terrain} />
    </svg>
  );
};

export interface ResourceCardProps {
  type: ResourceType;
  count?: number;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  buttonLabel?: string;
}

const CARD_SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; icon: number; label: string; badge: string }> = {
  sm: { box: 'w-14 h-[74px] p-1', icon: 22, label: 'text-[10px]', badge: 'text-[10px] px-1.5 py-0' },
  md: { box: 'w-[70px] h-[94px] p-1.5', icon: 28, label: 'text-[11px]', badge: 'text-xs px-2 py-0.5' },
  lg: { box: 'w-20 h-[108px] p-2', icon: 34, label: 'text-xs', badge: 'text-xs px-2 py-0.5' },
};

export const ResourceCard: React.FC<ResourceCardProps> = ({
  type,
  count,
  selected = false,
  onClick,
  disabled = false,
  size = 'md',
  buttonLabel,
}) => {
  const meta = RESOURCE_META[type];
  const dims = CARD_SIZE_CLASSES[size];
  const interactive = Boolean(onClick) && !disabled;

  const content = (
    <div
      data-resource-card={type}
      data-empty={disabled}
      className={[
        'relative flex flex-col items-center justify-between rounded-xl border-2 select-none transition-all duration-150 shadow-sm',
        dims.box,
        interactive ? 'cursor-pointer hover:-translate-y-1 hover:shadow-md active:translate-y-0' : '',
        disabled ? 'opacity-45 cursor-not-allowed grayscale-[30%]' : '',
        selected ? '-translate-y-1.5 ring-3 ring-amber-400 shadow-lg' : '',
      ].join(' ')}
      style={{
        borderColor: selected ? '#f59e0b' : meta.border,
        background: `linear-gradient(160deg, #ffffff 0%, ${meta.bg} 100%)`,
      }}
    >
      <span
        className={`resource-card-label font-bold tracking-tight leading-none ${dims.label}`}
        style={{ color: meta.color }}
      >
        {meta.label}
      </span>

      <div className="flex items-center justify-center flex-1">
        <ResourceIcon type={type} size={dims.icon} />
      </div>

      {count !== undefined ? (
        <span
          className={`resource-card-count rounded-full font-extrabold text-white leading-tight shadow-xs ${dims.badge}`}
          style={{ backgroundColor: meta.color }}
        >
          {count}
        </span>
      ) : (
        <span className="h-2" />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="rounded-xl"
        title={buttonLabel}
        aria-label={buttonLabel ?? `${meta.label}${count !== undefined ? ` (${count})` : ''}`}
      >
        {content}
      </button>
    );
  }

  return content;
};

export const DevCardIcon: React.FC<IconProps & { type: DevCardType }> = ({
  type,
  size = 20,
  className = '',
}) => {
  switch (type) {
    case 'knight':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Plume */}
          <path d="M16 4c-3 0-5 2-5 4.5h10C21 6 19 4 16 4Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.4" />
          {/* Helmet dome */}
          <path
            d="M8 14c0-4.5 3.6-7.5 8-7.5s8 3 8 7.5v7.5l-8 5-8-5V14Z"
            fill="#94a3b8"
            stroke="#334155"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Visor */}
          <path d="M10 14.5h12v3.5l-6 2.5-6-2.5v-3.5Z" fill="#334155" />
          <path d="M12 16h3M17 16h3" stroke="#e2e8f0" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'victoryPoint':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 23L3.5 10l6.5 5 6-8 6 8 6.5-5L27 23H5Z"
            fill="#fbbf24"
            stroke="#92400e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <rect x="5" y="23" width="22" height="4" rx="1.2" fill="#d97706" stroke="#92400e" strokeWidth="1.4" />
          <circle cx="16" cy="17" r="1.8" fill="#dc2626" />
          <circle cx="10.5" cy="19" r="1.4" fill="#2563eb" />
          <circle cx="21.5" cy="19" r="1.4" fill="#2563eb" />
        </svg>
      );

    case 'roadBuilding':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 26L12 6h4l-2 20H6Z"
            fill="#b45309"
            stroke="#451a03"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M18 26l-2-20h4l6 20h-8Z"
            fill="#d97706"
            stroke="#451a03"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M11 11l-1.2 4M9.2 18l-1.1 4M20.5 11l1.2 4M22.3 18l1.1 4" stroke="#fef3c7" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'yearOfPlenty':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Cornucopia horn */}
          <path
            d="M6 25c3 1 8-2 12-6l6-7c-3-2-6-3-9-1l-5 6c-3 3-6 6-4 8Z"
            fill="#d97706"
            stroke="#78350f"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Overflowing harvest */}
          <circle cx="22" cy="10" r="3" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
          <circle cx="25.5" cy="13.5" r="2.6" fill="#eab308" stroke="#713f12" strokeWidth="1.2" />
          <circle cx="19" cy="12" r="2.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
        </svg>
      );

    case 'monopoly':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {/* Bottom coin */}
          <ellipse cx="16" cy="23" rx="8.5" ry="3.5" fill="#d97706" stroke="#78350f" strokeWidth="1.4" />
          {/* Middle coin */}
          <ellipse cx="16" cy="18.5" rx="8.5" ry="3.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
          {/* Top coin */}
          <ellipse cx="16" cy="14" rx="8.5" ry="3.5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" />
          {/* Floating coin */}
          <circle cx="16" cy="8" r="3.5" fill="#fde047" stroke="#78350f" strokeWidth="1.3" />
          <path d="M16 6.4v3.2M14.8 8h2.4" stroke="#92400e" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );
  }
};

export const PieceIcon: React.FC<
  IconProps & { type: 'road' | 'settlement' | 'city'; color: PlayerColor }
> = ({ type, color, size = 20, className = '' }) => {
  const palette = PLAYER_COLOR_HEX[color];

  switch (type) {
    case 'road':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect
            x="4"
            y="12"
            width="24"
            height="8"
            rx="2.5"
            transform="rotate(-25 16 16)"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
          />
          <line
            x1="8"
            y1="19"
            x2="23"
            y2="12"
            stroke="#ffffff"
            strokeOpacity="0.4"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'settlement':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 15L16 6l10 9v11H6V15Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M6 15l10-9 10 9" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.2" />
        </svg>
      );

    case 'city':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 17l5-5 5 5v9H4V17Zm10-4V6l6-3 6 3v20H14V13Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="18" y="13" width="4" height="4" rx="0.5" fill="#ffffff" fillOpacity="0.35" />
        </svg>
      );
  }
};

export const TrophyIcon: React.FC<IconProps & { type: 'longestRoad' | 'largestArmy' }> = ({
  type,
  size = 18,
  className = '',
}) => {
  if (type === 'longestRoad') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M5 4h14v7c0 4.2-3 7.5-7 9-4-1.5-7-4.8-7-9V4Z"
          fill="#fbbf24"
          stroke="#92400e"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M9 16c0-3 6-4 6-8" stroke="#78350f" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M9 16c0-3 6-4 6-8" stroke="#fef3c7" strokeWidth="1" strokeDasharray="2 2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 4h14v7c0 4.2-3 7.5-7 9-4-1.5-7-4.8-7-9V4Z"
        fill="#f87171"
        stroke="#7f1d1d"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M8 8l8 8M16 8l-8 8" stroke="#fef2f2" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[18, 18]],
  2: [
    [11, 11],
    [25, 25],
  ],
  3: [
    [11, 11],
    [18, 18],
    [25, 25],
  ],
  4: [
    [11, 11],
    [25, 11],
    [11, 25],
    [25, 25],
  ],
  5: [
    [11, 11],
    [25, 11],
    [18, 18],
    [11, 25],
    [25, 25],
  ],
  6: [
    [11, 10],
    [25, 10],
    [11, 18],
    [25, 18],
    [11, 26],
    [25, 26],
  ],
};

export const DiceFace: React.FC<IconProps & { value: number; rolling?: boolean }> = ({
  value,
  size = 36,
  rolling = false,
  className = '',
}) => {
  const clamped = Math.min(6, Math.max(1, Math.round(value)));
  const pips = PIP_COORDS[clamped] ?? PIP_COORDS[1];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={`${rolling ? 'animate-spin' : ''} ${className}`}
      aria-label={`Die showing ${clamped}`}
    >
      {/* 3D bevel base */}
      <rect x="2" y="2" width="32" height="32" rx="7" fill="#d6ccb8" stroke="#7c6d56" strokeWidth="1.5" />
      {/* Inner raised face */}
      <rect x="3.5" y="3" width="29" height="29" rx="5.5" fill="#fffdf7" stroke="#ede5d4" strokeWidth="1" />
      {/* Pips */}
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="2.7" fill={clamped === 1 ? '#c92a2a' : '#212529'} />
      ))}
    </svg>
  );
};
