import { MAPS, type MapDefinition } from './maps.js';
import type {
  BoardBounds,
  BoardState,
  EdgeData,
  HarborData,
  HexTileData,
  MapType,
  PortType,
  VertexData,
} from './types.js';

export const HEX_SIZE = 100;

const CLASSIC_HARBOR_TYPES: PortType[] = [
  '3:1',
  'grain',
  'ore',
  '3:1',
  'wool',
  '3:1',
  '3:1',
  'brick',
  'lumber',
];

const EXPANDED_HARBOR_TYPES: PortType[] = [
  '3:1',
  'grain',
  'ore',
  '3:1',
  'wool',
  '3:1',
  '3:1',
  'brick',
  'lumber',
  '3:1',
  'wool',
];

export function axialToPixel(q: number, r: number): { x: number; y: number } {
  const x = HEX_SIZE * Math.sqrt(3) * (q + r / 2);
  const y = HEX_SIZE * (3 / 2) * r;
  return { x, y };
}

export function getAxialCoordsForMap(mapType: MapType): Array<{ q: number; r: number }> {
  const map: MapDefinition = MAPS[mapType];
  if (map.rows) {
    return map.rows.flatMap(([startQ, cells], r) =>
      Array.from(cells).flatMap((cell, i) => cell === '#' ? [{ q: startQ + i, r }] : [])
    );
  }

  const coords: Array<{ q: number; r: number }> = [];

  if (mapType === 'expanded56p') {
    // 7 rows with lengths 3-4-5-6-5-4-3 (30 hexes total)
    for (let r = -3; r <= 3; r++) {
      const qMin = Math.max(-3, -3 - r);
      const qMax = Math.min(2, 2 - r);
      for (let q = qMin; q <= qMax; q++) {
        coords.push({ q, r });
      }
    }
    return coords;
  }

  // classic4p and duel1v1: radius 2 hexagon (19 hexes)
  for (let r = -2; r <= 2; r++) {
    const qMin = Math.max(-2, -2 - r);
    const qMax = Math.min(2, 2 - r);
    for (let q = qMin; q <= qMax; q++) {
      coords.push({ q, r });
    }
  }
  return coords;
}

function vertexKey(x: number, y: number): string {
  return `${Math.round(x * 100)},${Math.round(y * 100)}`;
}

function edgeKey(v1: string, v2: string): string {
  return v1 < v2 ? `${v1}|${v2}` : `${v2}|${v1}`;
}

function locateHarbor(edge: EdgeData, hex: HexTileData) {
  const midX = (edge.x1 + edge.x2) / 2;
  const midY = (edge.y1 + edge.y2) / 2;
  const angle = Math.atan2(midY - hex.y, midX - hex.x);
  return {
    edge,
    angle,
    x: midX + Math.cos(angle) * 68,
    y: midY + Math.sin(angle) * 68,
  };
}

function chooseCustomHarbors(
  candidates: ReturnType<typeof locateHarbor>[],
  count: number,
  lakes: MapDefinition['lakeHarbors'],
) {
  const selected: typeof candidates = [];
  const occupiedVertices = new Set<string>();
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  function reserve(candidate: (typeof candidates)[number]) {
    selected.push(candidate);
    candidate.edge.vertexIds.forEach((id) => occupiedVertices.add(id));
  }

  for (const [q, r] of lakes ?? []) {
    const center = axialToPixel(q, r);
    const candidate = candidates.find((port) =>
      distance(port, center) < 30 && port.edge.vertexIds.every((id) => !occupiedVertices.has(id))
    );
    if (candidate) reserve(candidate);
  }

  while (selected.length < count) {
    let best: (typeof candidates)[number] | undefined;
    let bestSpacing = 0;
    for (const candidate of candidates) {
      if (candidate.edge.vertexIds.some((id) => occupiedVertices.has(id))) continue;
      const spacing = Math.min(...selected.map((port) => distance(port, candidate)));
      if (spacing > bestSpacing) {
        best = candidate;
        bestSpacing = spacing;
      }
    }
    if (!best) break;
    reserve(best);
  }

  return selected;
}

export function createBoardGeometry(mapType: MapType): BoardState {
  const map: MapDefinition = MAPS[mapType];
  const axialCoords = getAxialCoordsForMap(mapType);

  const hexes: Record<string, HexTileData> = {};
  const vertices: Record<string, VertexData> = {};
  const edges: Record<string, EdgeData> = {};
  const hexOrder: string[] = [];

  const vertexKeyToId = new Map<string, string>();
  const edgeKeyToId = new Map<string, string>();
  let nextVertexIdx = 0;
  let nextEdgeIdx = 0;

  for (let hIdx = 0; hIdx < axialCoords.length; hIdx++) {
    const { q, r } = axialCoords[hIdx];
    const hexId = `h_${hIdx}`;
    const { x, y } = axialToPixel(q, r);

    const hexVertexIds: string[] = [];
    const hexEdgeIds: string[] = [];

    for (let corner = 0; corner < 6; corner++) {
      const angle = Math.PI / 6 + corner * (Math.PI / 3);
      const vx = x + HEX_SIZE * Math.cos(angle);
      const vy = y + HEX_SIZE * Math.sin(angle);
      const vKey = vertexKey(vx, vy);

      let vId = vertexKeyToId.get(vKey);
      if (!vId) {
        vId = `v_${nextVertexIdx++}`;
        vertexKeyToId.set(vKey, vId);
        vertices[vId] = {
          id: vId,
          x: vx,
          y: vy,
          hexIds: [],
          edgeIds: [],
          adjacentVertexIds: [],
          port: null,
          building: null,
        };
      }

      if (!vertices[vId].hexIds.includes(hexId)) {
        vertices[vId].hexIds.push(hexId);
      }
      hexVertexIds.push(vId);
    }

    for (let i = 0; i < 6; i++) {
      const vAId = hexVertexIds[i];
      const vBId = hexVertexIds[(i + 1) % 6];
      const eKey = edgeKey(vAId, vBId);

      let eId = edgeKeyToId.get(eKey);
      if (!eId) {
        eId = `e_${nextEdgeIdx++}`;
        edgeKeyToId.set(eKey, eId);
        const vA = vertices[vAId];
        const vB = vertices[vBId];
        edges[eId] = {
          id: eId,
          vertexIds: [vAId, vBId],
          x1: vA.x,
          y1: vA.y,
          x2: vB.x,
          y2: vB.y,
          hexIds: [],
          adjacentEdgeIds: [],
          road: null,
        };

        if (!vA.edgeIds.includes(eId)) vA.edgeIds.push(eId);
        if (!vB.edgeIds.includes(eId)) vB.edgeIds.push(eId);
        if (!vA.adjacentVertexIds.includes(vBId)) vA.adjacentVertexIds.push(vBId);
        if (!vB.adjacentVertexIds.includes(vAId)) vB.adjacentVertexIds.push(vAId);
      }

      if (!edges[eId].hexIds.includes(hexId)) {
        edges[eId].hexIds.push(hexId);
      }
      hexEdgeIds.push(eId);
    }

    hexes[hexId] = {
      id: hexId,
      q,
      r,
      x,
      y,
      terrain: 'desert',
      numberToken: null,
      vertexIds: hexVertexIds,
      edgeIds: hexEdgeIds,
      hasRobber: false,
    };
    hexOrder.push(hexId);
  }

  const causewayVertices = new Set<string>();
  for (const [start, end] of map.causeways ?? []) {
    const endpoints = [start, end].map(([q, r, corner]) => {
      const hex = Object.values(hexes).find((tile) => tile.q === q && tile.r === r);
      const id = hex?.vertexIds[corner];
      if (!id) throw new Error(`Invalid causeway endpoint on ${mapType} at ${q},${r} corner ${corner}`);
      return vertices[id];
    });
    const [a, b] = endpoints;
    const id = `e_${nextEdgeIdx++}`;
    edges[id] = {
      id,
      vertexIds: [a.id, b.id],
      x1: a.x, y1: a.y, x2: b.x, y2: b.y,
      hexIds: [],
      adjacentEdgeIds: [],
      isCauseway: true,
      road: null,
    };
    a.edgeIds.push(id);
    b.edgeIds.push(id);
    a.adjacentVertexIds.push(b.id);
    b.adjacentVertexIds.push(a.id);
    causewayVertices.add(a.id);
    causewayVertices.add(b.id);
  }

  // Populate adjacentEdgeIds for all edges
  for (const edge of Object.values(edges)) {
    const adjSet = new Set<string>();
    for (const vId of edge.vertexIds) {
      for (const otherEdgeId of vertices[vId].edgeIds) {
        if (otherEdgeId !== edge.id) {
          adjSet.add(otherEdgeId);
        }
      }
    }
    edge.adjacentEdgeIds = Array.from(adjSet);
  }

  // Compute coastal edges and place harbors
  const coastalEdges = Object.values(edges).filter((e) => e.hexIds.length === 1);
  let centerX = 0;
  let centerY = 0;
  for (const h of Object.values(hexes)) {
    centerX += h.x;
    centerY += h.y;
  }
  centerX /= hexOrder.length;
  centerY /= hexOrder.length;

  coastalEdges.sort((a, b) => {
    const midAX = (a.x1 + a.x2) / 2;
    const midAY = (a.y1 + a.y2) / 2;
    const midBX = (b.x1 + b.x2) / 2;
    const midBY = (b.y1 + b.y2) / 2;
    const angleA = Math.atan2(midAY - centerY, midAX - centerX);
    const angleB = Math.atan2(midBY - centerY, midBX - centerX);
    return angleA - angleB;
  });

  const harborTypes = map.landHexes > 30
    ? Array.from({ length: 8 + map.landHexes / 10 }, (_, i) => EXPANDED_HARBOR_TYPES[i % EXPANDED_HARBOR_TYPES.length])
    : map.landHexes === 30 ? EXPANDED_HARBOR_TYPES : CLASSIC_HARBOR_TYPES;
  const candidates = coastalEdges
    .filter((edge) => edge.vertexIds.every((id) => !causewayVertices.has(id)))
    .map((edge) => locateHarbor(edge, hexes[edge.hexIds[0]]));
  const harborLocations = map.rows
    ? chooseCustomHarbors(candidates, harborTypes.length, map.lakeHarbors)
    : harborTypes.map((_, i) => candidates[Math.floor(i * candidates.length / harborTypes.length)]);

  const harbors: HarborData[] = harborLocations.map(({ edge, x, y, angle }, i) => {
    const type = harborTypes[i];
    for (const vertexId of edge.vertexIds) vertices[vertexId].port = type;
    return {
      id: `harbor_${i}`,
      type,
      edgeId: edge.id,
      vertexIds: edge.vertexIds,
      x,
      y,
      angle,
    };
  });

  // Compute bounds with padding for harbors
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const v of Object.values(vertices)) {
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }
  for (const hb of harbors) {
    if (hb.x < minX) minX = hb.x;
    if (hb.x > maxX) maxX = hb.x;
    if (hb.y < minY) minY = hb.y;
    if (hb.y > maxY) maxY = hb.y;
  }

  const PADDING = 120;
  const bounds: BoardBounds = {
    minX: minX - PADDING,
    maxX: maxX + PADDING,
    minY: minY - PADDING,
    maxY: maxY + PADDING,
  };

  return {
    hexes,
    vertices,
    edges,
    harbors,
    hexOrder,
    bounds,
  };
}
