import { TERRAIN_PALETTES, TerrainEmblem } from '../icons/TerrainEmblem';
import { HEX_SIZE, PIP_COUNT, type HexTileData } from '@catanible/shared';

function hexPoints(radius: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = i * Math.PI / 3 - Math.PI / 2;
    return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`;
  }).join(' ');
}

const OUTLINE = hexPoints(HEX_SIZE);
const INSET = hexPoints(94);
const INNER_RIM = hexPoints(90);
const TOKEN = 'M-28-27H28L34-21V20L28 26H-28L-34 20V-21Z';

export function RobberMeeple({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} pointerEvents="none">
      <ellipse cy="20" rx="16" ry="5" fill="#181b26" fillOpacity=".40" />
      <path d="M-14 18q0-18 8-24-10-16 5-20 15 2 8 20 7 7 8 24Z"
        fill="#383649" stroke="#191724" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M-10 17-5-3M-4-20q-6 3-4 9" fill="none" stroke="#a3899b" strokeWidth="2" strokeLinecap="round" />
      <path d="M-5-14h10l-2 5h-6Z" fill="#211e2b" />
      <path d="M-3-12h1m4 0h1" stroke="#f3cf91" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

interface HexTileProps {
  hex: HexTileData;
  isLastRolled?: boolean;
  rollId?: string;
  isBlockedRoll?: boolean;
  isLegalRobberTarget?: boolean;
  onClickRobber?: (hexId: string) => void;
  showRobber?: boolean;
  miniature?: boolean;
}

export function HexTile({
  hex, isLastRolled = false, rollId, isBlockedRoll = false, isLegalRobberTarget = false, onClickRobber,
  showRobber = true, miniature = false,
}: HexTileProps) {
  const palette = TERRAIN_PALETTES[hex.terrain];
  const token = hex.numberToken;
  const pips = token ? PIP_COUNT[token] : 0;
  const ink = token === 6 || token === 8 ? '#a52225' : '#232f2b';
  const activate = () => onClickRobber?.(hex.id);

  return (
    <g transform={`translate(${hex.x} ${hex.y})`}
      data-terrain={hex.terrain}
      className={isLegalRobberTarget ? 'board-robber-target' : undefined}
      role={isLegalRobberTarget ? 'button' : undefined}
      tabIndex={isLegalRobberTarget ? 0 : undefined}
      aria-label={isLegalRobberTarget ? `Move robber to ${hex.terrain} ${token ?? ''}`.trim() : undefined}
      onClick={isLegalRobberTarget ? activate : undefined}
      onKeyDown={isLegalRobberTarget ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      } : undefined}>
      <polygon points={OUTLINE} fill={palette.rim} stroke="#bc9a66" strokeWidth="2" />
      <polygon points={INSET} fill={palette.land} />
      <path d="M-81-47 0-94 81-47V-20Q0-29-81 4Z" fill={palette.light} opacity=".16" />
      <polygon points={INNER_RIM} fill="none" stroke={palette.light} strokeWidth="2" opacity=".69" />
      {!miniature && (
        <g fill="none" stroke={palette.ink} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
          transform={token ? 'translate(0 -26)' : 'translate(0 -9)'}>
          <path d="M-63 12l8-5m-8 11 14-6M53 6l9-3m-12 9 15-6" opacity=".38" />
          <TerrainEmblem terrain={hex.terrain} />
        </g>
      )}
      {isLastRolled && <polygon key={rollId} className="board-production-flash" points={INNER_RIM} fill="#ffe08c" fillOpacity=".23" stroke="#ffe08c" strokeWidth="4" />}
      {isBlockedRoll && <polygon points={INNER_RIM} fill="#592e39" fillOpacity=".28" stroke="#f8b68f" strokeWidth="4" strokeDasharray="11 7" />}
      {isLegalRobberTarget && <polygon className="board-robber-highlight" points={INNER_RIM} fill="#ff977c" stroke="#ffbd9a" strokeWidth="3" />}
      {token !== null && !miniature && (
        <g transform="translate(0 31)" pointerEvents="none">
          <path d={TOKEN} transform="translate(0 3)" fill="#382814" opacity=".35" />
          <path d={TOKEN} fill={isLastRolled ? '#ffe8a7' : '#fff6df'} stroke="#785e44" strokeWidth="1.8" />
          <text y="7" textAnchor="middle" fill={ink} fontSize="43" fontWeight="700" fontFamily="Barlow Condensed, sans-serif">{token}</text>
          {Array.from({ length: pips }, (_, i) => (
            <circle key={i} cx={(i - (pips - 1) / 2) * 8.2} cy="16" r="2.8" fill={ink} />
          ))}
        </g>
      )}
      {showRobber && hex.hasRobber && !miniature && <RobberMeeple x={33} y={29} />}
    </g>
  );
}
