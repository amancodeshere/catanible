import { createBoardGeometry } from './boardGeometry.js';
import { MAPS } from './maps.js';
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

export function shuffleArray<T>(items: readonly T[], random = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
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
  adj: Map<string, Set<string>>,
  random: () => number,
): Map<string, number> {
  // Fast random retry
  for (let attempt = 0; attempt < 500; attempt++) {
    const shuffled = shuffleArray(tokenPool, random);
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
  const otherTokens = shuffleArray(tokenPool.filter((t) => !isRedNumber(t)), random);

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

function scalePool<T>(pool: T[], size: number): T[] {
  const counts = new Map<T, number>();
  for (const item of pool) counts.set(item, (counts.get(item) ?? 0) + 1);
  const scaled: T[] = [];
  let cumulative = 0;
  for (const [item, count] of counts) {
    cumulative += count;
    const limit = Math.round(cumulative * size / pool.length);
    while (scaled.length < limit) scaled.push(item);
  }
  return scaled;
}

function assignLargeBalancedTokens(
  board: BoardState, hexIds: string[], tokens: number[], random: () => number
): Map<string, number> {
  // In axial coordinates (q - r) modulo three is different on every adjacent tile.
  const groups: string[][] = [[], [], []];
  for (const id of hexIds) {
    const { q, r } = board.hexes[id];
    groups[((q - r) % 3 + 3) % 3].push(id);
  }

  const red = shuffleArray(tokens.filter(isRedNumber), random);
  const other = shuffleArray(tokens.filter((token) => !isRedNumber(token)), random);
  const eligibleGroups = groups.filter((group) => group.length >= red.length);
  const safeGroup = eligibleGroups[Math.floor(random() * eligibleGroups.length)];
  const locations = shuffleArray(safeGroup, random).slice(0, red.length);
  const assignments = new Map(locations.map((id, i) => [id, red[i]]));
  for (const id of hexIds) {
    if (!assignments.has(id)) assignments.set(id, other.pop()!);
  }
  return assignments;
}

export function generateBoard(mapType: MapType, boardLayout: BoardLayout): BoardState {
  const board = createBoardGeometry(mapType);
  const adj = buildHexAdjacency(board);

  const isCustom = 'rows' in MAPS[mapType];
  const size = MAPS[mapType].landHexes;
  const isExpanded = size >= 30;
  const terrainPool = size > 30 ? scalePool(EXPANDED_TERRAIN_POOL, size)
    : isExpanded ? EXPANDED_TERRAIN_POOL : CLASSIC_TERRAIN_POOL;
  const producing = size - terrainPool.filter((terrain) => terrain === 'desert').length;
  const tokenPool = size > 30
    ? [
        ...scalePool(EXPANDED_TOKEN_POOL.filter((token) => token < 7), Math.floor(producing / 2))
          .flatMap((token) => [token, 14 - token]),
        ...(producing % 2 ? [9] : []),
      ]
    : isExpanded ? EXPANDED_TOKEN_POOL : CLASSIC_TOKEN_POOL;

  if (boardLayout === 'classic' && !isCustom) {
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

  // The fixed layout for a custom map is reproducible across clients.
  let seed = Array.from(mapType).reduce((value, char) => Math.imul(value, 31) + char.charCodeAt(0), 0);
  const random = boardLayout === 'classic'
    ? () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 0x100000000;
      }
    : Math.random;
  const shuffledTerrains = shuffleArray(terrainPool, random);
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

  if (boardLayout !== 'random') {
    const tokenMap = size > 30
      ? assignLargeBalancedTokens(board, nonDesertHexIds, tokenPool, random)
      : assignBalancedTokens(nonDesertHexIds, tokenPool, adj, random);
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
