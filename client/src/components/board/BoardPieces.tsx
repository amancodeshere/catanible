import React from 'react';
import {
  PLAYER_COLOR_HEX,
  type EdgeData,
  type PlayerColor,
  type PublicPlayerState,
  type VertexData,
} from '@catanible/shared';

function buildPlayerColorMap(players: PublicPlayerState[]): Map<string, PlayerColor> {
  const map = new Map<string, PlayerColor>();
  for (const p of players) {
    map.set(p.id, p.color);
  }
  return map;
}

function boardTarget(label: string, activate: (touch?: boolean) => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: (event: React.MouseEvent<SVGGElement>) => {
      const pointer = event.nativeEvent as PointerEvent;
      activate(event.detail > 0 && (pointer.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches));
    },
    onKeyDown(event: React.KeyboardEvent<SVGGElement>) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    },
  };
}

export interface RoadsLayerProps {
  edges: Record<string, EdgeData>;
  players: PublicPlayerState[];
  legalRoadEdgeIds: string[];
  showLegalRoads: boolean;
  playerColor: PlayerColor;
  selectedEdgeId?: string;
  onClickEdge: (edgeId: string, touch?: boolean) => void;
}

export const RoadsLayer: React.FC<RoadsLayerProps> = ({
  edges,
  players,
  legalRoadEdgeIds,
  showLegalRoads,
  playerColor,
  selectedEdgeId,
  onClickEdge,
}) => {
  const colorMap = React.useMemo(() => buildPlayerColorMap(players), [players]);
  const legalSet = React.useMemo(
    () => (showLegalRoads ? new Set(legalRoadEdgeIds) : new Set<string>()),
    [showLegalRoads, legalRoadEdgeIds]
  );

  const allEdges = Object.values(edges);

  return (
    <g>
      {/* Built roads */}
      {allEdges.map((edge) => {
        if (!edge.road) return null;
        const color = colorMap.get(edge.road.playerId) ?? 'red';
        const palette = PLAYER_COLOR_HEX[color];

        // Inset slightly from vertices so roads tuck cleanly under settlements
        const dx = edge.x2 - edge.x1;
        const dy = edge.y2 - edge.y1;
        const inset = 0.10;
        const x1 = edge.x1 + dx * inset;
        const y1 = edge.y1 + dy * inset;
        const x2 = edge.x2 - dx * inset;
        const y2 = edge.y2 - dy * inset;

        return (
          <g key={edge.id} style={{ pointerEvents: 'none' }}>
            {/* Drop shadow */}
            <line
              x1={x1}
              y1={y1 + 2}
              x2={x2}
              y2={y2 + 2}
              stroke="#000000"
              strokeOpacity="0.32"
              strokeWidth="18"
              strokeLinecap="round"
            />
            {/* Outer stroke */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={palette.stroke}
              strokeWidth="18"
              strokeLinecap="round"
            />
            {/* Main fill */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={palette.fill}
              strokeWidth="13"
              strokeLinecap="round"
            />
            {/* Bevel highlight */}
            <line
              x1={x1}
              y1={y1 - 1}
              x2={x2}
              y2={y2 - 1}
              stroke="#ffffff"
              strokeOpacity="0.58"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* Legal road placement targets */}
      {showLegalRoads &&
        allEdges.map((edge) => {
          if (!legalSet.has(edge.id)) return null;
          const dx = edge.x2 - edge.x1;
          const dy = edge.y2 - edge.y1;
          const inset = 0.16;
          const angle = Math.atan2(dy, dx) * 180 / Math.PI;
          const length = Math.hypot(dx, dy);
          const x1 = edge.x1 + dx * inset;
          const y1 = edge.y1 + dy * inset;
          const x2 = edge.x2 - dx * inset;
          const y2 = edge.y2 - dy * inset;

          return (
            <g
              key={`legal-${edge.id}`}
              {...boardTarget(edge.isCauseway ? 'Place road across causeway' : 'Place road', (touch) => onClickEdge(edge.id, touch))}
              className="board-placement-target"
              data-selected={edge.id === selectedEdgeId}
            >
              <rect className="board-road-hit" x={0} y={-18} width={length} height={36} rx="10"
                transform={`translate(${edge.x1} ${edge.y1}) rotate(${angle})`} fill="transparent" />
              <line className="board-placement-mark" x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="#fff0bd" strokeWidth="8" strokeDasharray="5 7" strokeLinecap="round" pointerEvents="none" />
              <g className="board-placement-preview" pointerEvents="none">
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={PLAYER_COLOR_HEX[playerColor].stroke} strokeWidth="18" strokeLinecap="round" />
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={PLAYER_COLOR_HEX[playerColor].fill} strokeWidth="12" strokeLinecap="round" />
              </g>
            </g>
          );
        })}
    </g>
  );
};

export interface BuildingsLayerProps {
  vertices: Record<string, VertexData>;
  players: PublicPlayerState[];
  legalSettlementVertexIds: string[];
  legalCityVertexIds: string[];
  showLegalSettlements: boolean;
  showLegalCities: boolean;
  playerColor: PlayerColor;
  selectedVertexId?: string;
  onClickVertex: (vertexId: string, touch?: boolean) => void;
}

function Structure({ x, y, color, city }: { x: number; y: number; color: PlayerColor; city: boolean }) {
  const palette = PLAYER_COLOR_HEX[color];
  return (
    <g transform={`translate(${x} ${y})`} data-structure={city ? 'city' : 'settlement'} pointerEvents="none" strokeLinejoin="round">
      <ellipse cy="13" rx={city ? 24 : 16} ry="5" fill="#1a2422" opacity=".35" />
      {city ? (
        <>
          <path d="M-22-8-8-21H12L25-11V8L12 19H-17L-22 14Z" fill={palette.fill} stroke={palette.stroke} strokeWidth="3" />
          <path d="M-22-8-8-21H12L25-11 12-1H-17Z" fill={palette.light} stroke={palette.stroke} strokeWidth="2" />
          <path d="M-17-1H12V19H-17ZM12-1l13-10V8l-13 11" fill={palette.stroke} opacity=".42" />
          <path d="M-7 19v-8a5 5 0 0 1 10 0v8Z" fill={palette.stroke} />
          <path d="M-13 5h4v3h-4ZM5 5h4v3H5ZM16 3l5-4v5l-5 4Z" fill={palette.light} />
          <path d="M-15-11-7-17H9l7 5-7 5H-9Z" fill={palette.fill} stroke={palette.stroke} strokeWidth="1.2" />
        </>
      ) : (
        <>
          <path d="M-14 7v-14L0-23 16-15 20-4v13L8 17Z" fill={palette.fill} stroke={palette.stroke} strokeWidth="3" />
          <path d="M8 17V1l12-5V9Z" fill={palette.stroke} opacity=".68" />
          <path d="M-14-7 0-23 16-15 20-4 8 2Z" fill={palette.light} stroke={palette.stroke} strokeWidth="2" />
          <path d="M0-23 8 2" stroke={palette.stroke} strokeWidth="1.6" />
          <path d="M-7 10V4q3-4 6 0v8Z" fill={palette.stroke} />
        </>
      )}
    </g>
  );
}

export const BuildingsLayer: React.FC<BuildingsLayerProps> = ({
  vertices,
  players,
  legalSettlementVertexIds,
  legalCityVertexIds,
  showLegalSettlements,
  showLegalCities,
  playerColor,
  selectedVertexId,
  onClickVertex,
}) => {
  const colorMap = React.useMemo(() => buildPlayerColorMap(players), [players]);
  const legalSettlementSet = React.useMemo(
    () => (showLegalSettlements ? new Set(legalSettlementVertexIds) : new Set<string>()),
    [showLegalSettlements, legalSettlementVertexIds]
  );
  const legalCitySet = React.useMemo(
    () => (showLegalCities ? new Set(legalCityVertexIds) : new Set<string>()),
    [showLegalCities, legalCityVertexIds]
  );

  const allVertices = Object.values(vertices);

  return (
    <g>
      {/* Built settlements and cities */}
      {allVertices.map((vertex) => {
        if (!vertex.building) return null;
        const color = colorMap.get(vertex.building.playerId) ?? 'red';
        const isLegalCityUpgrade = legalCitySet.has(vertex.id);

        return (
          <g
            key={vertex.id}
            {...(isLegalCityUpgrade ? boardTarget('Upgrade settlement to city', (touch) => onClickVertex(vertex.id, touch)) : undefined)}
            className={isLegalCityUpgrade ? 'board-placement-target board-city-upgrade' : undefined}
            data-selected={vertex.id === selectedVertexId}
          >
            <g className="board-building-piece">
              <Structure x={vertex.x} y={vertex.y} color={color} city={vertex.building.type === 'city'} />
            </g>

            {isLegalCityUpgrade && (
              <>
                <circle cx={vertex.x} cy={vertex.y} r="29" fill="transparent" />
                <circle className="board-placement-mark" cx={vertex.x} cy={vertex.y} r="24" fill="none" stroke="#fff0bd" strokeWidth="3" />
                <g className="board-placement-preview"><Structure x={vertex.x} y={vertex.y} color={color} city /></g>
              </>
            )}
          </g>
        );
      })}

      {/* Legal settlement target rings */}
      {showLegalSettlements &&
        allVertices.map((vertex) => {
          if (!legalSettlementSet.has(vertex.id)) return null;
          return (
            <g
              key={`legal-settlement-${vertex.id}`}
              transform={`translate(${vertex.x}, ${vertex.y})`}
              {...boardTarget('Place settlement', (touch) => onClickVertex(vertex.id, touch))}
              className="board-placement-target"
              data-selected={vertex.id === selectedVertexId}
            >
              <circle className="board-vertex-hit" r="27" fill="transparent" />
              <circle className="board-placement-mark" r="7" fill="#fff1cb" stroke="#3d5149" strokeWidth="2" pointerEvents="none" />
              <g className="board-placement-preview"><Structure x={0} y={0} color={playerColor} city={false} /></g>
            </g>
          );
        })}
    </g>
  );
};
