import React from 'react';
import { PIP_COUNT, type HexTileData, type TerrainType } from '@catanible/shared';

export const HEX_SIZE = 100;

function getHexPoints(radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    const x = (Math.cos(angle) * radius).toFixed(2);
    const y = (Math.sin(angle) * radius).toFixed(2);
    pts.push(`${x},${y}`);
  }
  return pts.join(' ');
}

const HEX_POINTS = getHexPoints(HEX_SIZE);

const TERRAIN_BASE_COLOR: Record<TerrainType, string> = {
  forest: '#2d6a3e',
  hills: '#c85a32',
  pasture: '#7cb342',
  fields: '#e9b949',
  mountains: '#6c757d',
  desert: '#e6cc9c',
};

const PineTree: React.FC<{ x: number; y: number; scale?: number; shade?: 'dark' | 'mid' | 'light' }> = ({
  x,
  y,
  scale = 1,
  shade = 'mid',
}) => {
  const colors =
    shade === 'dark'
      ? { top: '#1e522d', mid: '#184425', bot: '#12361c' }
      : shade === 'light'
      ? { top: '#3c8d52', mid: '#2f7542', bot: '#245d33' }
      : { top: '#2b733f', mid: '#215c31', bot: '#194726' };

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <rect x="-3" y="10" width="6" height="12" rx="1.5" fill="#5c3a21" />
      <polygon points="0,-32 -16,-6 16,-6" fill={colors.top} />
      <polygon points="0,-21 -20,4 20,4" fill={colors.mid} />
      <polygon points="0,-10 -24,14 24,14" fill={colors.bot} />
    </g>
  );
};

const MiniSheep: React.FC<{ x: number; y: number; flip?: boolean }> = ({ x, y, flip = false }) => (
  <g transform={`translate(${x}, ${y}) scale(${flip ? -1 : 1}, 1)`}>
    {/* Shadow */}
    <ellipse cx="0" cy="10" rx="13" ry="4" fill="#558b2f" fillOpacity="0.45" />
    {/* Legs */}
    <rect x="-7" y="4" width="2.4" height="6" rx="1" fill="#3e362e" />
    <rect x="3" y="4" width="2.4" height="6" rx="1" fill="#3e362e" />
    {/* Fluffy body */}
    <circle cx="-5" cy="0" r="6" fill="#ffffff" />
    <circle cx="2" cy="-2" r="6.5" fill="#ffffff" />
    <circle cx="-1" cy="3" r="5.5" fill="#f8fafc" />
    <circle cx="6" cy="2" r="5" fill="#ffffff" />
    {/* Head */}
    <ellipse cx="10" cy="-1" rx="4.2" ry="3.5" fill="#3e362e" />
    <circle cx="11" cy="-2" r="0.8" fill="#ffffff" />
  </g>
);

const TerrainArtwork: React.FC<{ terrain: TerrainType }> = ({ terrain }) => {
  switch (terrain) {
    case 'forest':
      return (
        <g>
          {/* Subtle clearing & canopy shadows */}
          <ellipse cx="0" cy="40" rx="75" ry="36" fill="#245732" />
          <ellipse cx="-28" cy="-36" rx="52" ry="26" fill="#357947" fillOpacity="0.45" />
          <PineTree x={-42} y={-24} scale={0.95} shade="dark" />
          <PineTree x={36} y={-26} scale={0.9} shade="light" />
          <PineTree x={0} y={-38} scale={1.05} shade="mid" />
          <PineTree x={-48} y={24} scale={1.05} shade="mid" />
          <PineTree x={44} y={22} scale={1.0} shade="dark" />
          <PineTree x={4} y={42} scale={1.1} shade="light" />
        </g>
      );

    case 'hills':
      return (
        <g>
          {/* Rolling terracotta clay hills */}
          <path d="M-105 25 Q-45 -35 20 20 T105 15 L105 105 L-105 105 Z" fill="#b24a25" />
          <path d="M-105 45 Q-15 -10 55 40 T105 35 L105 105 L-105 105 Z" fill="#d96b41" />
          <path d="M-105 -15 Q-55 -55 -5 -15 T105 -25 L105 10 L-105 10 Z" fill="#a5421f" fillOpacity="0.6" />
          {/* Clay brick stacks */}
          <g transform="translate(-44, 34)">
            <rect x="0" y="6" width="16" height="7" rx="1" fill="#e26d47" stroke="#7c2d12" strokeWidth="1.2" />
            <rect x="18" y="6" width="16" height="7" rx="1" fill="#cf5732" stroke="#7c2d12" strokeWidth="1.2" />
            <rect x="9" y="-1" width="16" height="7" rx="1" fill="#eb7d58" stroke="#7c2d12" strokeWidth="1.2" />
          </g>
          <g transform="translate(26, -34)">
            <rect x="0" y="6" width="14" height="6" rx="1" fill="#e26d47" stroke="#7c2d12" strokeWidth="1.2" />
            <rect x="6" y="0" width="14" height="6" rx="1" fill="#eb7d58" stroke="#7c2d12" strokeWidth="1.2" />
          </g>
        </g>
      );

    case 'pasture':
      return (
        <g>
          {/* Soft rolling meadow */}
          <ellipse cx="-20" cy="45" rx="85" ry="38" fill="#6ca136" />
          <ellipse cx="30" cy="-42" rx="68" ry="28" fill="#8bc34a" fillOpacity="0.6" />
          {/* Grass tufts */}
          <path d="M-54 10l-3-7m3 7l3-6m-3 6l0-8" stroke="#558b2f" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M48 -10l-3-7m3 7l3-6m-3 6l0-8" stroke="#558b2f" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M-12 58l-3-7m3 7l3-6m-3 6l0-8" stroke="#4a7c26" strokeWidth="1.8" strokeLinecap="round" />
          {/* Two cute fluffy sheep */}
          <MiniSheep x={-36} y={-28} />
          <MiniSheep x={34} y={34} flip />
        </g>
      );

    case 'fields':
      return (
        <g>
          {/* Golden harvest furrows */}
          <path d="M-100 30 Q0 0 100 35 L100 105 L-100 105 Z" fill="#d9a32e" />
          <path d="M-100 -35 Q0 -60 100 -30 L100 0 Q0 -25 -100 0 Z" fill="#f2c961" fillOpacity="0.55" />
          {/* Wheat stalk clusters */}
          {[
            [-48, -28],
            [-28, -36],
            [36, -30],
            [-46, 36],
            [32, 34],
            [52, 22],
            [0, 48],
          ].map(([wx, wy], i) => (
            <g key={i} transform={`translate(${wx}, ${wy})`}>
              <line x1="0" y1="14" x2="0" y2="-8" stroke="#9e7210" strokeWidth="1.8" strokeLinecap="round" />
              <ellipse cx="-2.5" cy="-6" rx="2.2" ry="4" transform="rotate(-18 -2.5 -6)" fill="#fde047" stroke="#9e7210" strokeWidth="0.9" />
              <ellipse cx="2.5" cy="-6" rx="2.2" ry="4" transform="rotate(18 2.5 -6)" fill="#facc15" stroke="#9e7210" strokeWidth="0.9" />
              <ellipse cx="0" cy="-11" rx="2" ry="3.5" fill="#fef08a" stroke="#9e7210" strokeWidth="0.9" />
            </g>
          ))}
        </g>
      );

    case 'mountains':
      return (
        <g>
          {/* Back jagged peaks */}
          <polygon points="-95,45 -45,-48 5,45" fill="#545b62" />
          <polygon points="-5,45 48,-54 98,45" fill="#495057" />
          {/* Snow caps back */}
          <polygon points="-45,-48 -60,-20 -50,-24 -44,-16 -36,-24 -30,-20" fill="#f8fafc" />
          <polygon points="48,-54 32,-24 42,-28 49,-19 57,-28 64,-23" fill="#f1f5f9" />
          {/* Center foreground mountain */}
          <polygon points="-62,68 0,-62 62,68" fill="#7c858e" />
          <polygon points="0,-62 62,68 0,68" fill="#5c646d" />
          {/* Snow cap center */}
          <polygon points="0,-62 -21,-18 -10,-24 -2,-14 8,-24 21,-18" fill="#ffffff" />
          <polygon points="0,-62 21,-18 8,-24 -2,-14 0,-32" fill="#e2e8f0" />
        </g>
      );

    case 'desert':
      return (
        <g>
          {/* Layered desert dunes */}
          <path d="M-105 22 Q-35 -14 35 22 T105 18 L105 105 L-105 105 Z" fill="#d8b982" />
          <path d="M-105 48 Q-10 20 65 50 T105 46 L105 105 L-105 105 Z" fill="#cba86d" />
          {/* Saguaro cactus */}
          <g transform="translate(38, 18)">
            <rect x="-4" y="-22" width="8" height="36" rx="4" fill="#3b7a44" stroke="#24522b" strokeWidth="1.2" />
            <path d="M-4 -4h-6a3 3 0 0 1-3-3v-7" fill="none" stroke="#3b7a44" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M4 -8h6a3 3 0 0 0 3-3v-6" fill="none" stroke="#3b7a44" strokeWidth="5" strokeLinecap="round" />
          </g>
          {/* Small desert pebbles */}
          <circle cx="-44" cy="36" r="3" fill="#b08e56" />
          <circle cx="-35" cy="40" r="2" fill="#9c7b46" />
        </g>
      );
  }
};

export const RobberMeeple: React.FC<{ x: number; y: number; scale?: number }> = ({
  x,
  y,
  scale = 1,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`} style={{ pointerEvents: 'none' }}>
    {/* Ground shadow */}
    <ellipse cx="0" cy="20" rx="16" ry="6" fill="#000000" fillOpacity="0.38" />
    {/* Robber body */}
    <path
      d="M-13 18 C-13 4 -9 -5 -6 -8 C-10 -12 -10 -22 0 -24 C10 -22 10 -12 6 -8 C9 -5 13 4 13 18 Z"
      fill="#2b2d33"
      stroke="#0f1115"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Hood & cloak highlight */}
    <path
      d="M-4 -20 C-7 -17 -6 -10 -2 -7"
      fill="none"
      stroke="#525866"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <ellipse cx="0" cy="-14" rx="4.5" ry="5" fill="#15171c" />
    {/* Subtle menacing eyes */}
    <circle cx="-1.6" cy="-14" r="0.9" fill="#e2e8f0" />
    <circle cx="1.6" cy="-14" r="0.9" fill="#e2e8f0" />
  </g>
);

export interface HexTileProps {
  hex: HexTileData;
  isLastRolled?: boolean;
  isLegalRobberTarget?: boolean;
  onClickRobber?: (hexId: string) => void;
  showRobber?: boolean;
}

export const HexTile: React.FC<HexTileProps> = ({
  hex,
  isLastRolled = false,
  isLegalRobberTarget = false,
  onClickRobber,
  showRobber = true,
}) => {
  const clipId = `hex-clip-${hex.id}`;
  const pipCount = hex.numberToken ? PIP_COUNT[hex.numberToken] ?? 0 : 0;
  const isHotNumber = hex.numberToken === 6 || hex.numberToken === 8;

  const handleClick = () => {
    if (isLegalRobberTarget && onClickRobber) {
      onClickRobber(hex.id);
    }
  };

  return (
    <g
      transform={`translate(${hex.x}, ${hex.y})`}
      onClick={handleClick}
      className={isLegalRobberTarget ? 'cursor-pointer group' : undefined}
    >
      <defs>
        <clipPath id={clipId}>
          <polygon points={HEX_POINTS} />
        </clipPath>
      </defs>

      {/* Base fill */}
      <polygon points={HEX_POINTS} fill={TERRAIN_BASE_COLOR[hex.terrain]} />

      {/* Clipped terrain illustration */}
      <g clipPath={`url(#${clipId})`}>
        <TerrainArtwork terrain={hex.terrain} />
      </g>

      {/* Warm sandy border */}
      <polygon
        points={HEX_POINTS}
        fill="none"
        stroke="#e7d3ad"
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Legal robber target highlight */}
      {isLegalRobberTarget && (
        <polygon
          points={HEX_POINTS}
          fill="#ef4444"
          fillOpacity="0.16"
          stroke="#ef4444"
          strokeWidth="4"
          strokeLinejoin="round"
          className="transition-opacity group-hover:fill-opacity-30"
        />
      )}

      {/* Number Token */}
      {hex.numberToken !== null && (
        <g transform="translate(0, 0)">
          {isLastRolled && (
            <circle
              cx="0"
              cy="0"
              r="30"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="4.5"
              className="animate-ping"
              style={{ transformOrigin: 'center' }}
            />
          )}
          {isLastRolled && (
            <circle cx="0" cy="0" r="28" fill="none" stroke="#f59e0b" strokeWidth="3.5" />
          )}

          {/* Drop shadow */}
          <circle cx="0" cy="2" r="24" fill="#000000" fillOpacity="0.22" />

          {/* Parchment disc */}
          <circle
            cx="0"
            cy="0"
            r="24"
            fill="#faf2dc"
            stroke="#8c6d46"
            strokeWidth="2.5"
          />
          <circle
            cx="0"
            cy="0"
            r="20.5"
            fill="none"
            stroke="#e4d4b1"
            strokeWidth="1"
          />

          {/* Number */}
          <text
            x="0"
            y="3"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={isHotNumber ? '21' : '19'}
            fontWeight="800"
            fontFamily="system-ui, -apple-system, sans-serif"
            fill={isHotNumber ? '#d62828' : '#2b2118'}
            style={{ userSelect: 'none' }}
          >
            {hex.numberToken}
          </text>

          {/* Probability pips */}
          <g transform="translate(0, 14.5)">
            {Array.from({ length: pipCount }).map((_, idx) => {
              const spacing = 4.6;
              const startX = -((pipCount - 1) * spacing) / 2;
              return (
                <circle
                  key={idx}
                  cx={startX + idx * spacing}
                  cy="0"
                  r="1.5"
                  fill={isHotNumber ? '#d62828' : '#4a3b2c'}
                />
              );
            })}
          </g>
        </g>
      )}

      {/* Pulsing red robber target ring */}
      {isLegalRobberTarget && (
        <g style={{ pointerEvents: 'none' }}>
          <circle
            cx="0"
            cy="0"
            r="34"
            fill="none"
            stroke="#ef4444"
            strokeWidth="3"
            strokeDasharray="6 4"
            className="animate-pulse"
          />
          <circle cx="0" cy="0" r="10" fill="#ef4444" fillOpacity="0.7" />
        </g>
      )}

      {/* Optional inline Robber meeple */}
      {showRobber && hex.hasRobber && <RobberMeeple x={0} y={hex.numberToken ? -4 : 0} />}
    </g>
  );
};
