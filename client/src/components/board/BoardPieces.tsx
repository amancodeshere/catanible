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

export interface RoadsLayerProps {
  edges: Record<string, EdgeData>;
  players: PublicPlayerState[];
  legalRoadEdgeIds: string[];
  showLegalRoads: boolean;
  onClickEdge: (edgeId: string) => void;
}

export const RoadsLayer: React.FC<RoadsLayerProps> = ({
  edges,
  players,
  legalRoadEdgeIds,
  showLegalRoads,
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
        const inset = 0.14;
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
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Outer stroke */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={palette.stroke}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Main fill */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={palette.fill}
              strokeWidth="8"
              strokeLinecap="round"
            />
            {/* Bevel highlight */}
            <line
              x1={x1}
              y1={y1 - 1}
              x2={x2}
              y2={y2 - 1}
              stroke="#ffffff"
              strokeOpacity="0.35"
              strokeWidth="2"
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
          const x1 = edge.x1 + dx * inset;
          const y1 = edge.y1 + dy * inset;
          const x2 = edge.x2 - dx * inset;
          const y2 = edge.y2 - dy * inset;

          return (
            <g
              key={`legal-${edge.id}`}
              onClick={() => onClickEdge(edge.id)}
              className="cursor-pointer group"
            >
              {/* Wide invisible hit area */}
              <line
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke="transparent"
                strokeWidth="24"
                strokeLinecap="round"
              />
              {/* Pulsing ghost bar */}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#fef08a"
                strokeOpacity="0.88"
                strokeWidth="11"
                strokeLinecap="round"
                className="animate-pulse transition-all group-hover:stroke-amber-300"
              />
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#f59e0b"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="6 4"
                className="group-hover:stroke-amber-500"
              />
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
  onClickVertex: (vertexId: string) => void;
}

const SettlementPiece: React.FC<{ x: number; y: number; color: PlayerColor }> = ({
  x,
  y,
  color,
}) => {
  const palette = PLAYER_COLOR_HEX[color];
  return (
    <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
      {/* Shadow */}
      <ellipse cx="0" cy="11" rx="13" ry="5" fill="#000000" fillOpacity="0.34" />
      {/* House body */}
      <path
        d="M-11 -1 L0 -12 L11 -1 L11 10 L-11 10 Z"
        fill={palette.fill}
        stroke={palette.stroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Roof highlight */}
      <path
        d="M-10 -1 L0 -11 L10 -1"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Doorway */}
      <rect x="-2.5" y="2.5" width="5" height="6.5" rx="1" fill={palette.stroke} fillOpacity="0.45" />
    </g>
  );
};

const CityPiece: React.FC<{ x: number; y: number; color: PlayerColor }> = ({
  x,
  y,
  color,
}) => {
  const palette = PLAYER_COLOR_HEX[color];
  return (
    <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
      {/* Shadow */}
      <ellipse cx="0" cy="13" rx="17" ry="6" fill="#000000" fillOpacity="0.36" />
      {/* Castle / Cathedral silhouette with spire */}
      <path
        d="M-15 2 L-9 -4 L-3 2 L-3 -10 L5 -17 L13 -10 L13 11 L-15 11 Z"
        fill={palette.fill}
        stroke={palette.stroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Spire highlight */}
      <path
        d="M-3 -10 L5 -17 L13 -10"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Windows */}
      <rect x="2.5" y="-5" width="5" height="6" rx="1" fill="#ffffff" fillOpacity="0.4" />
      <rect x="-10.5" y="3.5" width="4.5" height="5" rx="0.8" fill={palette.stroke} fillOpacity="0.45" />
    </g>
  );
};

export const BuildingsLayer: React.FC<BuildingsLayerProps> = ({
  vertices,
  players,
  legalSettlementVertexIds,
  legalCityVertexIds,
  showLegalSettlements,
  showLegalCities,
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
            onClick={isLegalCityUpgrade ? () => onClickVertex(vertex.id) : undefined}
            className={isLegalCityUpgrade ? 'cursor-pointer group' : undefined}
          >
            {vertex.building.type === 'settlement' ? (
              <SettlementPiece x={vertex.x} y={vertex.y} color={color} />
            ) : (
              <CityPiece x={vertex.x} y={vertex.y} color={color} />
            )}

            {/* City upgrade target ring over existing settlement */}
            {isLegalCityUpgrade && (
              <g transform={`translate(${vertex.x}, ${vertex.y})`}>
                <circle
                  cx="0"
                  cy="0"
                  r="19"
                  fill="#fbbf24"
                  fillOpacity="0.22"
                  stroke="#f59e0b"
                  strokeWidth="3"
                  className="animate-pulse group-hover:fill-opacity-40"
                />
                <circle cx="0" cy="0" r="24" fill="transparent" />
              </g>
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
              onClick={() => onClickVertex(vertex.id)}
              className="cursor-pointer group"
            >
              {/* Generous invisible hit area */}
              <circle cx="0" cy="0" r="22" fill="transparent" />
              {/* Outer pulsing ring */}
              <circle
                cx="0"
                cy="0"
                r="14"
                fill="#fef08a"
                fillOpacity="0.35"
                stroke="#f59e0b"
                strokeWidth="3"
                className="animate-pulse transition-transform group-hover:scale-125"
              />
              {/* Inner dot */}
              <circle
                cx="0"
                cy="0"
                r="6"
                fill="#fbbf24"
                stroke="#78350f"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
    </g>
  );
};
