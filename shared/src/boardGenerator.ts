import { createBoardGeometry } from './boardGeometry.js';
import type { BoardLayout, BoardState, MapType, TerrainType } from './types.js';

const CLASSIC_TERRAIN_POOL: TerrainType[] = [
  'forest', 'forest', 'forest', 'forest',
  'fields', 'fields', 'fields', 'fields',
  'pasture', 'pasture', 'pasture', 'pasture',
  'hills', 'hills', 'hills',
  'mountains', 'mountains', 'mountains',
  'desert',
];

const EXPANDED_TERRAIN_POOL: TerrainType[] = [
  'forest', 'forest', 'forest', 'forest', 'forest', 'forest',
  'fields', 'fields', 'fields', 'fields', 'fields', 'fields',
  'pasture', 'pasture', 'pasture', 'pasture', 'pasture', 'pasture',
  'hills', 'hills', 'hills', 'hills', 'hills',
  'mountains', 'mountains', 'mountains', 'mountains', 'mountains',
  'desert', 'desert',
];

const CLASSIC_TOKEN_POOL: number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

const EXPANDED_TOKEN_POOL: number[] = [
  2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6,
  8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12,
];

// Official Catan beginner/classic spiral token sequence (A through R)
const OFFICIAL_CLASSIC_SPIRAL_TOKENS: number[] = [
  5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11,
];

// Official classic terrain layout in spiral order (outer ring -> inner ring -> center desert)
const OFFICIAL_CLASSIC_TERRAINS: TerrainType[] = [
  'hills', 'pasture', 'forest', 'fields', 'hills', 'pasture',
  'hills', 'fields', 'mountains', 'pasture', 'forest', 'mountains',
  'forest', 'fields', 'mountains', 'pasture', 'forest', 'fields',
  'desert',
];

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildHexAdjacency(board: BoardState): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  for (const hexId of board.hexOrder) {
    adj.set(hexId, new Set());
  }
  for (const edge of Object.values(board.edges)) {
    if (edge.hexIds.length === 2) {
      const [h1, h2] = edge.hexIds;
      adj.get(h1)?.add(h2);
      adj.get(h2)?.add(h1);
    }
  }
  return adj;
}

function isRedNumber(n: number | null): boolean {
  return n === 6 || n === 8;
}

function hasAdjacentRedNumbers(
  hexIds: string[],
  tokensByHex: Map<string, number | null>,
  adj: Map<string, Set<string>>
): boolean {
  for (const hId of hexIds) {
    const tok = tokensByHex.get(hId) ?? null;
    if (!isRedNumber(tok)) continue;
    const neighbors = adj.get(hId);
    if (!neighbors) continue;
    for (const nId of neighbors) {
      if (isRedNumber(tokensByHex.get(nId) ?? null)) {
        return true;
      }
    }
  }
  return false;
}

function getSpiralHexOrder(board: BoardState, adj: Map<string, Set<string>>): string[] {
  // Peel outer layers counter-clockwise around board center
  const remaining = new Set(board.hexOrder);
  const result: string[] = [];

  let cx = 0;
  let cy = 0;
  for (const hId of board.hexOrder) {
    cx += board.hexes[hId].x;
    cy += board.hexes[hId].y;
  }
  cx /= board.hexOrder.length;
  cy /= board.hexOrder.length;

  while (remaining.size > 0) {
    // Boundary hexes of remaining set have < 6 neighbors inside remaining
    const ring: string[] = [];
    for (const hId of remaining) {
      let inCount = 0;
      for (const nId of adj.get(hId) ?? []) {
        if (remaining.has(nId)) inCount++;
      }
      if (inCount < 6) {
        ring.push(hId);
      }
    }

    const layer = ring.length > 0 ? ring : Array.from(remaining);
    layer.sort((a, b) => {
      const ha = board.hexes[a];
      const hb = board.hexes[b];
      const angA = Math.atan2(ha.y - cy, ha.x - cx);
      const angB = Math.atan2(hb.y - cy, hb.x - cx);
      return angA - angB;
    });

    for (const hId of layer) {
      result.push(hId);
      remaining.delete(hId);
    }
  }

  return result;
}

function assignBalancedTokens(
  nonDesertHexIds: string[],
  tokenPool: number[],
  adj: Map<string, Set<string>>
): Map<string, number> {
  // Fast random retry
  for (let attempt = 0; attempt < 500; attempt++) {
    const shuffled = shuffleArray(tokenPool);
    const map = new Map<string, number>();
    for (let i = 0; i < nonDesertHexIds.length; i++) {
      map.set(nonDesertHexIds[i], shuffled[i]);
    }
    if (!hasAdjacentRedNumbers(nonDesertHexIds, map, adj)) {
      return map;
    }
  }

  // Deterministic backtracking fallback: place red numbers first in an independent set, then others
  const redTokens = tokenPool.filter((t) => isRedNumber(t));
  const otherTokens = shuffleArray(tokenPool.filter((t) => !isRedNumber(t)));

  const chosenRedHexes: string[] = [];
  const hexSet = new Set(nonDesertHexIds);

  const backtrackRed = (idx: number): boolean => {
    if (chosenRedHexes.length === redTokens.length) return true;
    for (let i = idx; i < nonDesertHexIds.length; i++) {
      const candidate = nonDesertHexIds[i];
      const neighbors = adj.get(candidate) ?? new Set();
      let conflict = false;
      for (const rHex of chosenRedHexes) {
        if (neighbors.has(rHex)) {
          conflict = true;
          break;
        }
      }
      if (!conflict) {
        chosenRedHexes.push(candidate);
        if (backtrackRed(i + 1)) return true;
        chosenRedHexes.pop();
      }
    }
    return false;
  };

  backtrackRed(0);

  const result = new Map<string, number>();
  const redSet = new Set(chosenRedHexes);
  for (let i = 0; i < chosenRedHexes.length; i++) {
    result.set(chosenRedHexes[i], redTokens[i]);
  }
  let otherIdx = 0;
  for (const hId of hexSet) {
    if (!redSet.has(hId)) {
      result.set(hId, otherTokens[otherIdx++]);
    }
  }
  return result;
}

export function generateBoard(mapType: MapType, boardLayout: BoardLayout): BoardState {
  const board = createBoardGeometry(mapType);
  const adj = buildHexAdjacency(board);

  const isExpanded = mapType === 'expanded56p';
  const terrainPool = isExpanded ? EXPANDED_TERRAIN_POOL : CLASSIC_TERRAIN_POOL;
  const tokenPool = isExpanded ? EXPANDED_TOKEN_POOL : CLASSIC_TOKEN_POOL;

  if (boardLayout === 'classic') {
    const spiralOrder = getSpiralHexOrder(board, adj);
    const terrains = isExpanded
      ? shuffleArray(terrainPool)
      : OFFICIAL_CLASSIC_TERRAINS;
    const spiralTokens = isExpanded
      ? [...OFFICIAL_CLASSIC_SPIRAL_TOKENS, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12]
      : OFFICIAL_CLASSIC_SPIRAL_TOKENS;

    let tokenIdx = 0;
    let robberPlaced = false;
    for (let i = 0; i < spiralOrder.length; i++) {
      const hex = board.hexes[spiralOrder[i]];
      const terrain = terrains[i];
      hex.terrain = terrain;
      if (terrain === 'desert') {
        hex.numberToken = null;
        if (!robberPlaced) {
          hex.hasRobber = true;
          robberPlaced = true;
        }
      } else {
        hex.numberToken = spiralTokens[tokenIdx++] ?? null;
      }
    }
    return board;
  }

  // 'random' or 'balanced'
  const shuffledTerrains = shuffleArray(terrainPool);
  const nonDesertHexIds: string[] = [];
  let robberPlaced = false;

  for (let i = 0; i < board.hexOrder.length; i++) {
    const hexId = board.hexOrder[i];
    const hex = board.hexes[hexId];
    const terrain = shuffledTerrains[i];
    hex.terrain = terrain;
    if (terrain === 'desert') {
      hex.numberToken = null;
      if (!robberPlaced) {
        hex.hasRobber = true;
        robberPlaced = true;
      }
    } else {
      nonDesertHexIds.push(hexId);
    }
  }

  if (boardLayout === 'balanced') {
    const tokenMap = assignBalancedTokens(nonDesertHexIds, tokenPool, adj);
    for (const hId of nonDesertHexIds) {
      board.hexes[hId].numberToken = tokenMap.get(hId) ?? null;
    }
  } else {
    const shuffledTokens = shuffleArray(tokenPool);
    for (let i = 0; i < nonDesertHexIds.length; i++) {
      board.hexes[nonDesertHexIds[i]].numberToken = shuffledTokens[i];
    }
  }

  return board;
}
