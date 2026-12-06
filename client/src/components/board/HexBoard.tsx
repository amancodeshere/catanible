import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RESOURCE_META,
  type BoardState,
  type GamePhase,
  type LegalActions,
  type PublicPlayerState,
  type ResourceType,
  type RollDistributionEvent,
} from '@catanible/shared';
import { HarborPiece } from './HarborPiece';
import { HexTile, RobberMeeple } from './HexTile';
import { BuildingsLayer, RoadsLayer } from './BoardPieces';
import { ResourceIcon } from '../icons/ResourceIcons';

export type BuildMode = 'road' | 'settlement' | 'city' | 'none' | null;

export interface HexBoardProps {
  board: BoardState;
  players: PublicPlayerState[];
  lastDice: [number, number] | null;
  lastRollEvents: RollDistributionEvent[];
  legalActions: LegalActions;
  buildMode: BuildMode;
  phase: GamePhase;
  isMyTurn: boolean;
  onClickVertex: (vertexId: string) => void;
  onClickEdge: (edgeId: string) => void;
  onClickHex: (hexId: string) => void;
}

interface RollPopupItem {
  id: string;
  hexId: string;
  x: number;
  y: number;
  resource: ResourceType;
  amount: number;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.2;
const BOARD_PADDING = 95;

export const HexBoard: React.FC<HexBoardProps> = ({
  board,
  players,
  lastDice,
  lastRollEvents,
  legalActions,
  buildMode,
  phase,
  isMyTurn,
  onClickVertex,
  onClickEdge,
  onClickHex,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
  });

  // Floating resource-gain popups
  const [popups, setPopups] = useState<RollPopupItem[]>([]);
  const popupBatchRef = useRef(0);

  useEffect(() => {
    if (!lastRollEvents || lastRollEvents.length === 0) {
      return;
    }

    popupBatchRef.current += 1;
    const batchId = popupBatchRef.current;

    // Aggregate gains by hex + resource so multiple settlements on one hex combine cleanly
    const grouped = new Map<string, { hexId: string; resource: ResourceType; amount: number }>();
    for (const ev of lastRollEvents) {
      const key = `${ev.hexId}:${ev.resource}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.amount += ev.amount;
      } else {
        grouped.set(key, { hexId: ev.hexId, resource: ev.resource, amount: ev.amount });
      }
    }

    const items: RollPopupItem[] = [];
    let idx = 0;
    for (const entry of grouped.values()) {
      const hex = board.hexes[entry.hexId];
      if (!hex) continue;
      items.push({
        id: `${batchId}-${idx++}-${entry.hexId}`,
        hexId: entry.hexId,
        x: hex.x,
        y: hex.y - 26,
        resource: entry.resource,
        amount: entry.amount,
      });
    }

    setPopups(items);
    const timer = window.setTimeout(() => {
      setPopups((prev) => (prev.length > 0 && prev[0]?.id.startsWith(`${batchId}-`) ? [] : prev));
    }, 2200);

    return () => window.clearTimeout(timer);
  }, [lastRollEvents, board.hexes]);

  // Base viewBox derived from board.bounds
  const baseBounds = useMemo(() => {
    const minX = board.bounds.minX - BOARD_PADDING;
    const maxX = board.bounds.maxX + BOARD_PADDING;
    const minY = board.bounds.minY - BOARD_PADDING;
    const maxY = board.bounds.maxY + BOARD_PADDING;
    const width = Math.max(400, maxX - minX);
    const height = Math.max(400, maxY - minY);
    return {
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      width,
      height,
    };
  }, [board.bounds]);

  const viewBox = useMemo(() => {
    const vbW = baseBounds.width / zoom;
    const vbH = baseBounds.height / zoom;
    const vbX = baseBounds.cx + pan.x - vbW / 2;
    const vbY = baseBounds.cy + pan.y - vbH / 2;
    return { x: vbX, y: vbY, width: vbW, height: vbH };
  }, [baseBounds, zoom, pan]);

  const handleWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((prev) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev * factor).toFixed(3)))));
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0) return;
      dragStateRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
    },
    [pan.x, pan.y]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const drag = dragStateRef.current;
      if (!drag.active) return;

      const dxPx = e.clientX - drag.startX;
      const dyPx = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dxPx, dyPx) < 4) return;

      if (!drag.moved) {
        drag.moved = true;
        setIsDragging(true);
      }

      const svgEl = svgRef.current;
      if (!svgEl) return;
      const rect = svgEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const worldPerPx = Math.max(viewBox.width / rect.width, viewBox.height / rect.height);
      setPan({
        x: drag.startPanX - dxPx * worldPerPx,
        y: drag.startPanY - dyPx * worldPerPx,
      });
    },
    [viewBox.width, viewBox.height]
  );

  const endDrag = useCallback(() => {
    dragStateRef.current.active = false;
    setIsDragging(false);
  }, []);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(MAX_ZOOM, Number((prev * 1.2).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(MIN_ZOOM, Number((prev / 1.2).toFixed(2))));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const diceTotal = lastDice ? lastDice[0] + lastDice[1] : null;
  const showLegalSettlements =
    isMyTurn &&
    (phase === 'SETUP_SETTLEMENT_1' ||
      phase === 'SETUP_SETTLEMENT_2' ||
      (phase === 'MAIN' && buildMode === 'settlement'));

  const showLegalCities = isMyTurn && phase === 'MAIN' && buildMode === 'city';

  const showLegalRoads =
    isMyTurn &&
    (phase === 'SETUP_ROAD_1' ||
      phase === 'SETUP_ROAD_2' ||
      phase === 'ROAD_BUILDING' ||
      (phase === 'MAIN' && buildMode === 'road'));

  const legalRobberSet = useMemo(
    () =>
      isMyTurn && phase === 'MOVE_ROBBER'
        ? new Set(legalActions.legalRobberHexIds)
        : new Set<string>(),
    [isMyTurn, phase, legalActions.legalRobberHexIds]
  );

  const robberHex = useMemo(
    () => Object.values(board.hexes).find((h) => h.hasRobber) ?? null,
    [board.hexes]
  );

  // Subtle decorative ocean wave ripples
  const wavePositions = useMemo(() => {
    const cx = baseBounds.cx;
    const cy = baseBounds.cy;
    return [
      { x: cx - 380, y: cy - 260 },
      { x: cx + 340, y: cy - 290 },
      { x: cx - 420, y: cy + 120 },
      { x: cx + 400, y: cy + 170 },
      { x: cx - 180, y: cy + 360 },
      { x: cx + 220, y: cy - 380 },
      { x: cx + 10, y: cy + 390 },
      { x: cx - 340, y: cy - 70 },
      { x: cx + 370, y: cy - 40 },
    ];
  }, [baseBounds]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none rounded-2xl bg-[#1971a8] shadow-inner">
      {/* Floating Zoom / Pan Controls */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1 rounded-xl bg-slate-900/65 backdrop-blur-md p-1 border border-white/15 shadow-lg">
        <button
          type="button"
          onClick={handleZoomIn}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-white font-bold text-base hover:bg-white/15 active:scale-95 transition"
          title="Zoom In"
          aria-label="Zoom In"
        >
          +
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-white font-bold text-base hover:bg-white/15 active:scale-95 transition"
          title="Zoom Out"
          aria-label="Zoom Out"
        >
          −
        </button>
        <button
          type="button"
          onClick={handleResetView}
          className="px-2 h-7 flex items-center justify-center rounded-lg text-white/90 font-semibold text-xs hover:bg-white/15 active:scale-95 transition"
          title="Reset Board View"
        >
          Reset
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        className={`w-full h-full touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <defs>
          <radialGradient id="colonist-ocean-grad" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#2ea3dd" />
            <stop offset="100%" stopColor="#1971a8" />
          </radialGradient>

          <style>{`
            @keyframes catanFloatUp {
              0% {
                opacity: 0;
                transform: translateY(8px) scale(0.85);
              }
              18% {
                opacity: 1;
                transform: translateY(-4px) scale(1.06);
              }
              80% {
                opacity: 1;
                transform: translateY(-28px) scale(1);
              }
              100% {
                opacity: 0;
                transform: translateY(-42px) scale(0.95);
              }
            }
            .catan-roll-popup {
              animation: catanFloatUp 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
            }
          `}</style>
        </defs>

        {/* 1. Ocean */}
        <rect
          x={viewBox.x - 1000}
          y={viewBox.y - 1000}
          width={viewBox.width + 2000}
          height={viewBox.height + 2000}
          fill="url(#colonist-ocean-grad)"
        />

        {/* 2. Waves */}
        <g opacity="0.22" style={{ pointerEvents: 'none' }}>
          {wavePositions.map((w, idx) => (
            <g key={idx} transform={`translate(${w.x}, ${w.y})`}>
              <path
                d="M-32 0 Q-16 -9 0 0 T32 0"
                fill="none"
                stroke="#e0f2fe"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M-20 12 Q-8 5 4 12 T28 12"
                fill="none"
                stroke="#bae6fd"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>

        {/* 3. Harbors */}
        <g>
          {board.harbors.map((harbor) => (
            <HarborPiece key={harbor.id} harbor={harbor} vertices={board.vertices} />
          ))}
        </g>

        {/* 4. HexTiles */}
        <g>
          {board.hexOrder.map((hexId) => {
            const hex = board.hexes[hexId];
            if (!hex) return null;
            const isLastRolled =
              diceTotal !== null &&
              diceTotal !== 7 &&
              hex.numberToken === diceTotal &&
              !hex.hasRobber;

            return (
              <HexTile
                key={hex.id}
                hex={hex}
                isLastRolled={isLastRolled}
                isLegalRobberTarget={legalRobberSet.has(hex.id)}
                onClickRobber={onClickHex}
                showRobber={false}
              />
            );
          })}
        </g>

        {/* 5. Roads */}
        <RoadsLayer
          edges={board.edges}
          players={players}
          legalRoadEdgeIds={legalActions.legalRoadEdgeIds}
          showLegalRoads={showLegalRoads}
          onClickEdge={onClickEdge}
        />

        {/* 6. Buildings */}
        <BuildingsLayer
          vertices={board.vertices}
          players={players}
          legalSettlementVertexIds={legalActions.legalSettlementVertexIds}
          legalCityVertexIds={legalActions.legalCityVertexIds}
          showLegalSettlements={showLegalSettlements}
          showLegalCities={showLegalCities}
          onClickVertex={onClickVertex}
        />

        {/* 7. Robber */}
        {robberHex && (
          <RobberMeeple
            x={robberHex.x}
            y={robberHex.numberToken !== null ? robberHex.y - 4 : robberHex.y}
          />
        )}

        {/* 8. Roll Popups */}
        <g style={{ pointerEvents: 'none' }}>
          {popups.map((popup) => {
            const meta = RESOURCE_META[popup.resource];
            return (
              <g key={popup.id} transform={`translate(${popup.x}, ${popup.y})`}>
                <g className="catan-roll-popup">
                  <rect
                    x="-28"
                    y="-15"
                    width="56"
                    height="30"
                    rx="15"
                    fill="#ffffff"
                    stroke={meta.border}
                    strokeWidth="2.5"
                  />
                  <svg x="-21" y="-10" width="20" height="20">
                    <ResourceIcon type={popup.resource} size={20} />
                  </svg>
                  <text
                    x="10"
                    y="1"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="14"
                    fontWeight="900"
                    fill={meta.color}
                  >
                    +{popup.amount}
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
