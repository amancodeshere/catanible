import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RESOURCE_META,
  type BoardState,
  type GamePhase,
  type LegalActions,
  type PlayerColor,
  type PublicPlayerState,
  type ResourceType,
  type RollDistributionEvent,
} from '@catanible/shared';
import { Check, Crosshair, Minus, Plus, X } from 'lucide-react';
import { Causeways } from './Causeways';
import { Coastline } from './Coastline';
import { HarborPiece } from './HarborPiece';
import { HexTile, RobberMeeple } from './HexTile';
import { BuildingsLayer, RoadsLayer } from './BoardPieces';
import { ResourceIcon } from '../icons/ResourceIcons';

export type BuildMode = 'road' | 'settlement' | 'city' | 'none' | null;

export interface HexBoardProps {
  board: BoardState;
  players: PublicPlayerState[];
  lastDice: [number, number] | null;
  rollId?: string;
  lastRollEvents: RollDistributionEvent[];
  legalActions: LegalActions;
  buildMode: BuildMode;
  phase: GamePhase;
  isMyTurn: boolean;
  playerColor: PlayerColor;
  onClickVertex: (vertexId: string) => void;
  onClickEdge: (edgeId: string) => void;
  onClickHex: (hexId: string) => void;
}

interface RollPopupItem {
  id: string;
  x: number;
  y: number;
  resource: ResourceType;
  amount: number;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 4.5;
const FIT_INSET = 60;

export const HexBoard: React.FC<HexBoardProps> = ({
  board,
  players,
  lastDice,
  rollId,
  lastRollEvents,
  legalActions,
  buildMode,
  phase,
  isMyTurn,
  playerColor,
  onClickVertex,
  onClickEdge,
  onClickHex,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const maxZoom = board.hexOrder.length >= 60 ? MAX_ZOOM : 2.5;
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [selection, setSelection] = useState<{ kind: 'road' | 'settlement' | 'city'; id: string } | null>(null);

  useEffect(() => {
    setSelection(null);
  }, [phase, buildMode, isMyTurn]);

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

  const popups = useMemo(() => {
    const grouped = new Map<string, RollPopupItem>();
    for (const event of lastRollEvents) {
      const hex = board.hexes[event.hexId];
      if (!hex) continue;
      const id = `${rollId}:${event.hexId}:${event.resource}`;
      const previous = grouped.get(id);
      if (previous) {
        previous.amount += event.amount;
      } else {
        grouped.set(id, { id, x: hex.x, y: hex.y - 26, resource: event.resource, amount: event.amount });
      }
    }
    return [...grouped.values()];
  }, [rollId, lastRollEvents, board.hexes]);

  // Base viewBox derived from board.bounds
  const baseBounds = useMemo(() => {
    const minX = board.bounds.minX + FIT_INSET;
    const maxX = board.bounds.maxX - FIT_INSET;
    const minY = board.bounds.minY + FIT_INSET;
    const maxY = board.bounds.maxY - FIT_INSET;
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

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    function handleWheel(event: WheelEvent) {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.1 : 0.9;
      const nextZoom = Math.min(maxZoom, Math.max(MIN_ZOOM, zoom * factor));
      const matrix = svg?.getScreenCTM();
      if (matrix && nextZoom !== zoom) {
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        const offset = 1 - zoom / nextZoom;
        setPan(({ x, y }) => ({
          x: x + (point.x - baseBounds.cx - x) * offset,
          y: y + (point.y - baseBounds.cy - y) * offset,
        }));
      }
      setZoom(nextZoom);
    }

    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  }, [zoom, maxZoom, baseBounds.cx, baseBounds.cy]);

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
    setZoom((prev) => Math.min(maxZoom, Number((prev * 1.26).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(MIN_ZOOM, Number((prev / 1.26).toFixed(2))));
  };

  const handleResetView = () => {
    setSelection(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const diceTotal = lastDice ? lastDice[0] + lastDice[1] : null;
  const directBuild = isMyTurn && phase === 'MAIN' && buildMode === 'none';
  const showLegalSettlements =
    isMyTurn &&
    (phase === 'SETUP_SETTLEMENT_1' ||
      phase === 'SETUP_SETTLEMENT_2' ||
      (phase === 'MAIN' && (directBuild || buildMode === 'settlement')));

  const showLegalCities = isMyTurn && phase === 'MAIN' && (directBuild || buildMode === 'city');

  const showLegalRoads =
    isMyTurn &&
    (phase === 'SETUP_ROAD_1' ||
      phase === 'SETUP_ROAD_2' ||
      phase === 'ROAD_BUILDING' ||
      (phase === 'MAIN' && (directBuild || buildMode === 'road')));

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

  const selectedEdgeId = selection?.kind === 'road' && showLegalRoads &&
    legalActions.legalRoadEdgeIds.includes(selection.id) ? selection.id : undefined;
  const selectedVertexId = selection && (
    (selection.kind === 'city' && showLegalCities && legalActions.legalCityVertexIds.includes(selection.id)) ||
    (selection.kind === 'settlement' && showLegalSettlements && legalActions.legalSettlementVertexIds.includes(selection.id))
  ) ? selection.id : undefined;

  function selectPlacement(kind: 'road' | 'settlement' | 'city', id: string, touch?: boolean) {
    const commit = kind === 'road' ? onClickEdge : onClickVertex;
    if (!touch) {
      setSelection(null);
      commit(id);
      return;
    }
    setSelection({ kind, id });
    const svg = svgRef.current;
    const detailZoom = svg && svg.clientWidth < 575
      ? Math.min(maxZoom, Math.max(1.55, .37 * Math.max(baseBounds.width / svg.clientWidth, baseBounds.height / svg.clientHeight)))
      : 1;
    if (zoom < detailZoom) {
      const edge = board.edges[id];
      const target = kind === 'road' ? { x: (edge.x1 + edge.x2) / 2, y: (edge.y1 + edge.y2) / 2 } : board.vertices[id];
      setZoom(detailZoom);
      setPan({ x: target.x - baseBounds.cx, y: target.y - baseBounds.cy });
    }
  }

  return (
    <div className="ocean-board">
      <div className="board-tools" role="group" aria-label="Board view">
        <button type="button" onClick={handleZoomOut} disabled={zoom <= MIN_ZOOM} aria-label="Zoom out" title="Zoom out">
          <Minus size={17} />
        </button>
        <button type="button" onClick={handleResetView} aria-label="Fit map" title="Fit map">
          <Crosshair size={16} />
        </button>
        <button type="button" onClick={handleZoomIn} disabled={zoom >= maxZoom} aria-label="Zoom in" title="Zoom in">
          <Plus size={17} />
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        preserveAspectRatio="xMidYMid meet"
        onClickCapture={(event) => {
          if (event.detail > 0 && dragStateRef.current.moved) event.stopPropagation();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        data-direct-build={directBuild}
        className={`w-full h-full touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <defs>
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

        <Coastline board={board} />
        <Causeways edges={board.edges} />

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
                rollId={rollId}
                isBlockedRoll={hex.hasRobber && diceTotal !== null && hex.numberToken === diceTotal}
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
          playerColor={playerColor}
          selectedEdgeId={selectedEdgeId}
          onClickEdge={(id, touch) => selectPlacement('road', id, touch)}
        />

        {/* 6. Buildings */}
        <BuildingsLayer
          vertices={board.vertices}
          players={players}
          legalSettlementVertexIds={legalActions.legalSettlementVertexIds}
          legalCityVertexIds={legalActions.legalCityVertexIds}
          showLegalSettlements={showLegalSettlements}
          showLegalCities={showLegalCities}
          playerColor={playerColor}
          selectedVertexId={selectedVertexId}
          onClickVertex={(id, touch) => selectPlacement(legalActions.legalCityVertexIds.includes(id) ? 'city' : 'settlement', id, touch)}
        />

        {/* 7. Robber */}
        {robberHex && (
          <RobberMeeple
            x={robberHex.x + (robberHex.numberToken ? -51 : 33)}
            y={robberHex.y + 22}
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
      {(selectedEdgeId || selectedVertexId) && (
        <div className="board-confirmation">
          <button type="button" className="game-primary" onClick={() => {
            if (selectedEdgeId) onClickEdge(selectedEdgeId);
            if (selectedVertexId) onClickVertex(selectedVertexId);
            setSelection(null);
          }}>
            <Check size={17} /> {selection?.kind === 'city' ? 'Upgrade here' : 'Place here'}
          </button>
          <button type="button" className="board-confirm-cancel" aria-label="Cancel placement" onClick={() => setSelection(null)}><X size={18} /></button>
        </div>
      )}
    </div>
  );
};
