import React from 'react';
import {
  PLAYER_COLOR_HEX,
  RESOURCE_META,
  type DevCardType,
  type PlayerColor,
  type ResourceType,
} from '@catanible/shared';

interface IconProps {
  size?: number;
  className?: string;
}

export const ResourceIcon: React.FC<IconProps & { type: ResourceType }> = ({
  type,
  size = 20,
  className = '',
}) => {
  switch (type) {
    case 'lumber':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Back pine log */}
          <rect x="6" y="7" width="18" height="7" rx="3.5" fill="#6b3e1b" stroke="#3e220d" strokeWidth="1.5" />
          <circle cx="20.5" cy="10.5" r="2.6" fill="#e6be8a" stroke="#3e220d" strokeWidth="1.2" />
          <circle cx="20.5" cy="10.5" r="1" fill="#8b5a2b" />
          {/* Bottom left log */}
          <rect x="4" y="15" width="18" height="7" rx="3.5" fill="#7c4820" stroke="#3e220d" strokeWidth="1.5" />
          <circle cx="18.5" cy="18.5" r="2.6" fill="#ecc998" stroke="#3e220d" strokeWidth="1.2" />
          <circle cx="18.5" cy="18.5" r="1" fill="#8b5a2b" />
          {/* Front right log */}
          <rect x="10" y="18" width="18" height="7" rx="3.5" fill="#8f5426" stroke="#3e220d" strokeWidth="1.5" />
          <circle cx="24.5" cy="21.5" r="2.6" fill="#f3d5a5" stroke="#3e220d" strokeWidth="1.2" />
          <circle cx="24.5" cy="21.5" r="1" fill="#8b5a2b" />
          {/* Bark grain lines */}
          <path d="M8 10.5h7M6 18.5h7M12 21.5h7" stroke="#4a2a10" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'brick':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Bottom row */}
          <rect x="3" y="18" width="12" height="7" rx="1.2" fill="#c84b31" stroke="#6d2314" strokeWidth="1.5" />
          <rect x="17" y="18" width="12" height="7" rx="1.2" fill="#b84027" stroke="#6d2314" strokeWidth="1.5" />
          {/* Middle row */}
          <rect x="9" y="11" width="14" height="7" rx="1.2" fill="#dc5a3e" stroke="#6d2314" strokeWidth="1.5" />
          {/* Top brick */}
          <rect x="5" y="5" width="12" height="6" rx="1.2" fill="#e56b50" stroke="#6d2314" strokeWidth="1.5" />
          {/* Highlights */}
          <path d="M5 19.8h8M19 19.8h8M11 12.8h10M7 6.8h8" stroke="#f6a895" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'wool':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Legs */}
          <rect x="10" y="22" width="2.6" height="5" rx="1.2" fill="#3a332c" />
          <rect x="19" y="22" width="2.6" height="5" rx="1.2" fill="#3a332c" />
          {/* Fluffy fleece body */}
          <path
            d="M9.5 22.5c-2.6 0-4.5-1.8-4.5-4.1 0-1.6.9-3 2.3-3.7-.2-.5-.3-1-.3-1.6 0-2.5 2.1-4.5 4.7-4.5.8 0 1.6.2 2.3.6.8-1 2-1.7 3.5-1.7 2.2 0 4 1.5 4.4 3.5 1.8.6 3.1 2.2 3.1 4.1 0 1.4-.7 2.7-1.8 3.5.3.5.4 1 .4 1.6 0 1.8-1.5 3.3-3.4 3.3H9.5Z"
            fill="#ffffff"
            stroke="#5a5248"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Ears */}
          <ellipse cx="22.8" cy="14" rx="2.6" ry="1.4" transform="rotate(-20 22.8 14)" fill="#4a4036" />
          {/* Head */}
          <ellipse cx="23.5" cy="16.8" rx="4.2" ry="3.8" fill="#4a4036" stroke="#2d2620" strokeWidth="1.3" />
          {/* Top wool puff */}
          <circle cx="22.6" cy="13.5" r="2.1" fill="#ffffff" stroke="#5a5248" strokeWidth="1" />
          {/* Eyes */}
          <circle cx="22.4" cy="16.4" r="0.75" fill="#ffffff" />
          <circle cx="25" cy="16.4" r="0.75" fill="#ffffff" />
          {/* Cute nose */}
          <path d="M23.2 18.6c.4.3.8.3 1.2 0" stroke="#e2b4a8" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );

    case 'grain':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Stalks */}
          <path
            d="M16 27V8M16 25c-2.2-4.5-4.5-8.5-6.5-14M16 25c2.2-4.5 4.5-8.5 6.5-14"
            stroke="#9a6b0c"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Tie */}
          <rect x="12.5" y="20" width="7" height="2.4" rx="1.2" fill="#b45309" stroke="#78350f" strokeWidth="1" />
          {/* Center wheat head */}
          <ellipse cx="16" cy="6.5" rx="2.2" ry="3" fill="#f5b82e" stroke="#855806" strokeWidth="1.2" />
          <ellipse cx="14.1" cy="10.2" rx="1.9" ry="2.6" transform="rotate(-24 14.1 10.2)" fill="#facc48" stroke="#855806" strokeWidth="1.1" />
          <ellipse cx="17.9" cy="10.2" rx="1.9" ry="2.6" transform="rotate(24 17.9 10.2)" fill="#facc48" stroke="#855806" strokeWidth="1.1" />
          <ellipse cx="14.1" cy="14.4" rx="1.9" ry="2.5" transform="rotate(-24 14.1 14.4)" fill="#f5b82e" stroke="#855806" strokeWidth="1.1" />
          <ellipse cx="17.9" cy="14.4" rx="1.9" ry="2.5" transform="rotate(24 17.9 14.4)" fill="#f5b82e" stroke="#855806" strokeWidth="1.1" />
          {/* Side heads */}
          <ellipse cx="9.2" cy="10.8" rx="1.8" ry="2.6" transform="rotate(-22 9.2 10.8)" fill="#facc48" stroke="#855806" strokeWidth="1.1" />
          <ellipse cx="22.8" cy="10.8" rx="1.8" ry="2.6" transform="rotate(22 22.8 10.8)" fill="#facc48" stroke="#855806" strokeWidth="1.1" />
        </svg>
      );

    case 'ore':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 32 32"
          fill="none"
          className={className}
          aria-hidden="true"
        >
          {/* Main faceted boulder */}
          <polygon
            points="6,23 4,15 11,7 21,6 28,14 25,24 14,26"
            fill="#6b7280"
            stroke="#272b33"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Light & shadow facets */}
          <polygon points="11,7 21,6 17,15 8,14" fill="#9ca3af" />
          <polygon points="17,15 28,14 25,24 14,26" fill="#4b5563" />
          <polygon points="6,23 8,14 17,15 14,26" fill="#5b6370" />
          {/* Metallic mineral vein / crystal glints */}
          <polygon points="13,11 16,9 18,12 15,14" fill="#cbd5e1" />
          <polygon points="19,17 22,16 23,19 20,20" fill="#e2e8f0" />
        </svg>
      );
  }
};

export interface ResourceCardProps {
  type: ResourceType;
  count?: number;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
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
}) => {
  const meta = RESOURCE_META[type];
  const dims = CARD_SIZE_CLASSES[size];
  const interactive = Boolean(onClick) && !disabled;

  const content = (
    <div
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
        className={`font-bold tracking-tight leading-none ${dims.label}`}
        style={{ color: meta.color }}
      >
        {meta.label}
      </span>

      <div className="flex items-center justify-center flex-1">
        <ResourceIcon type={type} size={dims.icon} />
      </div>

      {count !== undefined ? (
        <span
          className={`rounded-full font-extrabold text-white leading-tight shadow-xs ${dims.badge}`}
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
        className="focus:outline-none"
        aria-label={`${meta.label}${count !== undefined ? ` (${count})` : ''}`}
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
