import { describe, expect, it } from 'vitest';
import {
  applyAction,
  computeLongestRoadForPlayer,
  createBoardGeometry,
  createInitialGameState,
  CUSTOM_MAP_TYPES,
  LARGE_MAP_TYPES,
  HEX_SIZE,
  DEFAULT_GAME_SETTINGS,
  MAPS,
  axialToPixel,
  EMPTY_RESOURCES,
  generateBoard,
  getBestTradeRatio,
  getLegalActions,
  recalculateLongestRoad,
  toClientGameState,
  totalResources,
} from '../index.js';
import type { GameSettings, GameState, RoomPlayer } from '../types.js';

function makeRoomPlayers(count = 4): RoomPlayer[] {
  const colors = ['red', 'blue', 'orange', 'white', 'green', 'brown'] as const;
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: '🦊',
    color: colors[i],
    isHost: i === 0,
    isBot: false,
    ready: true,
    connected: true,
  }));
}

function makeSettings(overrides: Partial<GameSettings> = {}): GameSettings {
  return { ...DEFAULT_GAME_SETTINGS, ...overrides };
}

function completeSetup(initial: GameState): GameState {
  let state = initial;
  while (
    state.phase === 'SETUP_SETTLEMENT_1' ||
    state.phase === 'SETUP_ROAD_1' ||
    state.phase === 'SETUP_SETTLEMENT_2' ||
    state.phase === 'SETUP_ROAD_2'
  ) {
    const pid = state.activePlayerId;
    const legal = getLegalActions(state, pid);
    if (state.phase === 'SETUP_SETTLEMENT_1' || state.phase === 'SETUP_SETTLEMENT_2') {
      const res = applyAction(state, {
        type: 'PLACE_SETTLEMENT',
        playerId: pid,
        vertexId: legal.legalSettlementVertexIds[0],
      });
      expect(res.error).toBeUndefined();
      state = res.state;
    } else {
      const res = applyAction(state, {
        type: 'PLACE_ROAD',
        playerId: pid,
        edgeId: legal.legalRoadEdgeIds[0],
      });
      expect(res.error).toBeUndefined();
      state = res.state;
    }
  }
  return state;
}

function resolveRobberIfNeeded(state: GameState, playerId: string): GameState {
  let next = state;
  if (next.phase === 'MOVE_ROBBER') {
    const hexId = getLegalActions(next, playerId).legalRobberHexIds[0];
    const res = applyAction(next, { type: 'MOVE_ROBBER', playerId, hexId });
    expect(res.error).toBeUndefined();
    next = res.state;
  }
  if (next.phase === 'STEAL') {
    const res = applyAction(next, {
      type: 'STEAL_FROM',
      playerId,
      targetPlayerId: next.stealCandidates[0],
    });
    expect(res.error).toBeUndefined();
    next = res.state;
  }
  return next;
}

describe('boardGeometry', () => {
  it('generates exact counts for classic4p (19 hexes, 54 vertices, 72 edges, 9 harbors)', () => {
    const board = createBoardGeometry('classic4p');
    expect(board.hexOrder).toHaveLength(19);
    expect(Object.keys(board.vertices)).toHaveLength(54);
    expect(Object.keys(board.edges)).toHaveLength(72);
    expect(board.harbors).toHaveLength(9);
  });

  it('generates exact counts for duel1v1', () => {
    const board = createBoardGeometry('duel1v1');
    expect(board.hexOrder).toHaveLength(19);
    expect(Object.keys(board.vertices)).toHaveLength(54);
    expect(Object.keys(board.edges)).toHaveLength(72);
    expect(board.harbors).toHaveLength(9);
  });

  it('generates 30 hexes and 11 harbors for expanded56p', () => {
    const board = createBoardGeometry('expanded56p');
    expect(board.hexOrder).toHaveLength(30);
    expect(board.harbors).toHaveLength(11);
    expect(Object.keys(board.vertices).length).toBeGreaterThan(70);
    expect(Object.keys(board.edges).length).toBeGreaterThan(95);
  });

  it('populates vertex/edge/hex adjacency and harbor port assignments', () => {
    const board = createBoardGeometry('classic4p');
    for (const hex of Object.values(board.hexes)) {
      expect(hex.vertexIds).toHaveLength(6);
      expect(hex.edgeIds).toHaveLength(6);
    }
    for (const edge of Object.values(board.edges)) {
      expect(edge.vertexIds).toHaveLength(2);
      expect(edge.hexIds.length).toBeGreaterThanOrEqual(1);
      expect(edge.hexIds.length).toBeLessThanOrEqual(2);
      expect(edge.adjacentEdgeIds.length).toBeGreaterThanOrEqual(2);
    }
    for (const harbor of board.harbors) {
      expect(board.vertices[harbor.vertexIds[0]].port).toBe(harbor.type);
      expect(board.vertices[harbor.vertexIds[1]].port).toBe(harbor.type);
    }
    expect(board.bounds.minX).toBeLessThan(0);
    expect(board.bounds.maxX).toBeGreaterThan(0);
  });
});

describe('custom maps', () => {
  it.each(CUSTOM_MAP_TYPES)('%s has a connected road network, working ports and a complete setup', (mapType) => {
    const map = MAPS[mapType];
    const state = createInitialGameState('custom', 'MAPS', makeRoomPlayers(map.maxPlayers),
      makeSettings({ mapType, maxPlayers: map.maxPlayers }));
    const { board } = state;
    expect(board.hexOrder).toHaveLength(map.landHexes);
    const vertices = Object.keys(board.vertices);
    const visited = new Set([vertices[0]]);
    for (const id of visited) {
      for (const neighbor of board.vertices[id].adjacentVertexIds) visited.add(neighbor);
    }
    expect(visited.size).toBe(vertices.length);
    expect(board.harbors).toHaveLength(map.landHexes > 30 ? 8 + map.landHexes / 10 : map.landHexes === 30 ? 11 : 9);
    expect(new Set(board.harbors.flatMap(({ vertexIds }) => vertexIds)).size).toBe(board.harbors.length * 2);
    for (const harbor of board.harbors) {
      expect(board.edges[harbor.edgeId].hexIds).toHaveLength(1);
      for (const id of harbor.vertexIds) expect(board.vertices[id].port).toBe(harbor.type);
    }
    if ('lakeHarbors' in map) {
      for (const [q, r] of map.lakeHarbors) {
        const lake = axialToPixel(q, r);
        expect(board.harbors.some(({ x, y }) => Math.hypot(x - lake.x, y - lake.y) < 30)).toBe(true);
      }
    }
    expect(state.bank.ore).toBe(map.landHexes >= 30 ? 24 + (map.landHexes - 30) / 5 : 19);
    expect(completeSetup(state).phase).toBe('PRE_ROLL');
  });

  it.each(CUSTOM_MAP_TYPES)('%s deals valid terrain and tokens for all board layouts', (mapType) => {
    const fixed = generateBoard(mapType, 'classic');
    expect(generateBoard(mapType, 'classic')).toEqual(fixed);
    for (const layout of ['random', 'balanced', 'classic'] as const) {
      const board = generateBoard(mapType, layout);
      const tiles = Object.values(board.hexes);
      expect(tiles.filter((hex) => hex.hasRobber)).toHaveLength(1);
      const resources = tiles.filter((hex) => hex.terrain !== 'desert');
      const size = MAPS[mapType].landHexes;
      expect(tiles).toHaveLength(size);
      expect(resources).toHaveLength(size - (size === 19 ? 1 : Math.round(size / 15)));
      expect(new Set(resources.map(({ terrain }) => terrain)).size).toBe(5);
      expect(resources.every(({ numberToken }) => numberToken !== null && numberToken >= 2 && numberToken <= 12 && numberToken !== 7)).toBe(true);
      if (layout !== 'random') {
        const hotTiles = new Set(tiles.filter(({ numberToken }) => numberToken === 6 || numberToken === 8).map(({ id }) => id));
        expect(Object.values(board.edges).every(({ hexIds }) => hexIds.filter((id) => hotTiles.has(id)).length < 2)).toBe(true);
      }
    }
  });
});

describe('large map causeways', () => {
  it.each(LARGE_MAP_TYPES)('%s keeps its crossings between land tiles', (mapType) => {
    const { edges, hexes } = createBoardGeometry(mapType);
    for (const edge of Object.values(edges).filter((candidate) => candidate.isCauseway)) {
      expect(edge.hexIds).toHaveLength(0);
      for (let step = 1; step < 20; step++) {
        const x = edge.x1 + (edge.x2 - edge.x1) * step / 20;
        const y = edge.y1 + (edge.y2 - edge.y1) * step / 20;
        expect(Object.values(hexes).some((hex) => {
          const dx = Math.abs(x - hex.x);
          const dy = Math.abs(y - hex.y);
          return dx < HEX_SIZE * Math.sqrt(3) / 2 - .001 && dy + dx / Math.sqrt(3) < HEX_SIZE - .001;
        })).toBe(false);
      }
    }
  });

  it('lets a road connect across a channel and extend from the far shore', () => {
    const state = createInitialGameState('crossing', 'MAPS', makeRoomPlayers(6), makeSettings({ mapType: 'ternStrait' }));
    const crossing = Object.values(state.board.edges).find((edge) => edge.isCauseway)!;
    const [start, end] = crossing.vertexIds;
    const placed = applyAction(state, { type: 'PLACE_SETTLEMENT', playerId: 'p1', vertexId: start });
    expect(placed.error).toBeUndefined();
    expect(getLegalActions(placed.state, 'p1').legalRoadEdgeIds).toContain(crossing.id);
    const road = applyAction(placed.state, { type: 'PLACE_ROAD', playerId: 'p1', edgeId: crossing.id });
    expect(road.error).toBeUndefined();
    const mainTurn = { ...road.state, phase: 'MAIN' as const, activePlayerId: 'p1' };
    Object.assign(mainTurn.players[0].resources, { lumber: 2, brick: 2 });
    const farRoad = mainTurn.board.vertices[end].edgeIds.find((id) => id !== crossing.id)!;
    expect(getLegalActions(mainTurn, 'p1').legalRoadEdgeIds).toContain(farRoad);
    const continued = applyAction(mainTurn, { type: 'BUILD_ROAD', playerId: 'p1', edgeId: farRoad });
    expect(continued.error).toBeUndefined();
    expect(computeLongestRoadForPlayer(continued.state.board, 'p1')).toBe(2);
  });
});

describe('boardGenerator', () => {
  it('places robber on desert and correct terrain/token counts for classic4p', () => {
    const board = generateBoard('classic4p', 'random');
    const deserts = Object.values(board.hexes).filter((h) => h.terrain === 'desert');
    expect(deserts).toHaveLength(1);
    expect(deserts[0].hasRobber).toBe(true);
    expect(deserts[0].numberToken).toBeNull();
    const withTokens = Object.values(board.hexes).filter((h) => h.numberToken !== null);
    expect(withTokens).toHaveLength(18);
  });

  it('places 2 deserts and 28 tokens for expanded56p', () => {
    const board = generateBoard('expanded56p', 'balanced');
    const deserts = Object.values(board.hexes).filter((h) => h.terrain === 'desert');
    expect(deserts).toHaveLength(2);
    expect(deserts.filter((d) => d.hasRobber)).toHaveLength(1);
    const withTokens = Object.values(board.hexes).filter((h) => h.numberToken !== null);
    expect(withTokens).toHaveLength(28);
  });

  it('never places adjacent 6 or 8 tokens in balanced layout', () => {
    for (let run = 0; run < 15; run++) {
      const board = generateBoard('classic4p', 'balanced');
      for (const edge of Object.values(board.edges)) {
        if (edge.hexIds.length === 2) {
          const t1 = board.hexes[edge.hexIds[0]].numberToken;
          const t2 = board.hexes[edge.hexIds[1]].numberToken;
          const isRed1 = t1 === 6 || t1 === 8;
          const isRed2 = t2 === 6 || t2 === 8;
          expect(isRed1 && isRed2).toBe(false);
        }
      }
    }
  });

  it('supports classic spiral layout', () => {
    const board = generateBoard('classic4p', 'classic');
    const deserts = Object.values(board.hexes).filter((h) => h.terrain === 'desert');
    expect(deserts).toHaveLength(1);
    expect(deserts[0].hasRobber).toBe(true);
  });
});

describe('setup snake draft & initial state', () => {
  it('follows snake draft order and grants resources on 2nd settlement', () => {
    const players = makeRoomPlayers(4);
    let state = createInitialGameState(
      'g1',
      'ABCD',
      players,
      makeSettings({ boardLayout: 'classic' })
    );
    expect(state.setupOrder).toEqual(['p1', 'p2', 'p3', 'p4', 'p4', 'p3', 'p2', 'p1']);
    expect(state.bank.lumber).toBe(19);
    expect(state.devDeck).toHaveLength(25);

    state = completeSetup(state);
    expect(state.phase).toBe('PRE_ROLL');
    expect(state.activePlayerId).toBe('p1');
    for (const p of state.players) {
      expect(p.visibleVP).toBe(2);
      expect(p.piecesRemaining.settlements).toBe(3);
      expect(p.piecesRemaining.roads).toBe(13);
      expect(totalResources(p.resources)).toBeGreaterThanOrEqual(1);
    }
  });

  it('supports duel1v1 2-player snake draft', () => {
    const state = completeSetup(
      createInitialGameState(
        'g_duel',
        'DUEL',
        makeRoomPlayers(2),
        makeSettings({ mapType: 'duel1v1', maxPlayers: 2 })
      )
    );
    expect(state.setupOrder).toEqual(['p1', 'p2', 'p2', 'p1']);
    expect(state.phase).toBe('PRE_ROLL');
    expect(state.activePlayerId).toBe('p1');
  });

  it('uses expanded bank (24) and dev deck (34) for expanded56p', () => {
    const state = createInitialGameState(
      'g2',
      'EFGH',
      makeRoomPlayers(6),
      makeSettings({ mapType: 'expanded56p', maxPlayers: 6 })
    );
    expect(state.bank.ore).toBe(24);
    expect(state.devDeck).toHaveLength(34);
  });
});

describe('building rules, distance rule & city upgrades', () => {
  it('enforces distance rule on settlement placement', () => {
    const state = createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings());
    const legalBefore = getLegalActions(state, 'p1').legalSettlementVertexIds;
    const chosen = legalBefore[0];
    const adj = state.board.vertices[chosen].adjacentVertexIds;

    const res = applyAction(state, {
      type: 'PLACE_SETTLEMENT',
      playerId: 'p1',
      vertexId: chosen,
    });
    expect(res.error).toBeUndefined();
    const afterSetupRoad = applyAction(res.state, {
      type: 'PLACE_ROAD',
      playerId: 'p1',
      edgeId: getLegalActions(res.state, 'p1').legalRoadEdgeIds[0],
    }).state;

    const legalP2 = getLegalActions(afterSetupRoad, 'p2').legalSettlementVertexIds;
    for (const adjV of adj) {
      expect(legalP2).not.toContain(adjV);
    }
  });

  it('builds settlement along road and upgrades to city for +1 VP', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state = applyAction(state, {
      type: 'ROLL_DICE',
      playerId: 'p1',
      forcedDice: [2, 3],
    }).state;

    // Give p1 enough resources to build 2 roads, 1 settlement, and 1 city
    state.players[0].resources = { lumber: 3, brick: 3, wool: 1, grain: 3, ore: 3 };
    const road1 = getLegalActions(state, 'p1').legalRoadEdgeIds[0];
    state = applyAction(state, { type: 'BUILD_ROAD', playerId: 'p1', edgeId: road1 }).state;

    // Upgrade existing settlement to city
    const cityVertex = getLegalActions(state, 'p1').legalCityVertexIds[0];
    const vpBefore = state.players[0].visibleVP;
    const res = applyAction(state, {
      type: 'UPGRADE_CITY',
      playerId: 'p1',
      vertexId: cityVertex,
    });
    expect(res.error).toBeUndefined();
    expect(res.state.board.vertices[cityVertex].building?.type).toBe('city');
    expect(res.state.players[0].visibleVP).toBe(vpBefore + 1);
    expect(res.state.players[0].piecesRemaining.cities).toBe(3);
    expect(res.state.players[0].piecesRemaining.settlements).toBe(4);
  });

  it('blocks road connectivity through an opponent settlement', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(2), makeSettings())
    );
    state.phase = 'MAIN';
    for (const v of Object.values(state.board.vertices)) v.building = null;
    for (const e of Object.values(state.board.edges)) e.road = null;

    const hex = state.board.hexes[state.board.hexOrder[0]];
    const e0 = hex.edgeIds[0];
    const sharedV = state.board.edges[e0].vertexIds[1];
    const e1 = hex.edgeIds[1]; // shares sharedV with e0

    state.board.edges[e0].road = { playerId: 'p1' };
    state.board.vertices[sharedV].building = { playerId: 'p2', type: 'settlement' };
    state.players[0].resources = { lumber: 2, brick: 2, wool: 0, grain: 0, ore: 0 };

    const legalRoads = getLegalActions(state, 'p1').legalRoadEdgeIds;
    expect(legalRoads).not.toContain(e1);
  });
});

describe('dice roll, balanced dice, resource distribution & bank shortage', () => {
  it('distributes 1 per settlement and 2 per city, blocked by robber', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    const targetHex = Object.values(state.board.hexes).find(
      (h) => h.numberToken !== null && !h.hasRobber
    )!;
    const vId = targetHex.vertexIds[0];
    state.board.vertices[vId].building = { playerId: 'p1', type: 'city' };
    const before = totalResources(state.players[0].resources);

    const rollNum = targetHex.numberToken!;
    const d1 = Math.min(6, Math.max(1, Math.floor(rollNum / 2)));
    const d2 = rollNum - d1;
    const res = applyAction(state, {
      type: 'ROLL_DICE',
      playerId: 'p1',
      forcedDice: [d1, d2],
    });
    expect(res.error).toBeUndefined();
    expect(res.state.phase).toBe('MAIN');
    const gained = totalResources(res.state.players[0].resources) - before;
    expect(gained).toBeGreaterThanOrEqual(2);
    const rollLog = res.state.logs[res.state.logs.length - 1];
    expect(rollLog.type).toBe('roll');
    expect(rollLog.dice).toEqual([d1, d2]);
    expect(totalResources(rollLog.production!.p1)).toBe(gained);

    for (const hex of Object.values(state.board.hexes)) hex.hasRobber = hex.id === targetHex.id;
    const blocked = applyAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [d1, d2] });
    expect(blocked.state.lastRollEvents.some((event) => event.hexId === targetHex.id)).toBe(false);
    expect(blocked.state.logs[blocked.state.logs.length - 1].blockedTerrain).toBe(targetHex.terrain);
  });

  it('refills balancedDiceDeck when <= 5 cards remain', () => {
    let state = completeSetup(
      createInitialGameState(
        'g1',
        'ABCD',
        makeRoomPlayers(4),
        makeSettings({ balancedDice: true })
      )
    );
    state.balancedDiceDeck = [4, 5, 6, 8, 9]; // 5 cards remaining
    const res = applyAction(state, { type: 'ROLL_DICE', playerId: 'p1' });
    expect(res.error).toBeUndefined();
    expect(res.state.balancedDiceDeck).toHaveLength(35);
    expect(res.state.lastDice).not.toBeNull();
  });

  it('handles bank shortage: 0 to all if >1 players owed, remaining stock if 1 player owed', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    for (const v of Object.values(state.board.vertices)) v.building = null;

    const forestHex = Object.values(state.board.hexes).find(
      (h) => h.terrain === 'forest' && h.numberToken !== null && !h.hasRobber
    )!;
    const rollNum = forestHex.numberToken!;
    const d1 = Math.min(6, Math.max(1, Math.floor(rollNum / 2)));
    const d2 = rollNum - d1;

    state.board.vertices[forestHex.vertexIds[0]].building = {
      playerId: 'p1',
      type: 'settlement',
    };
    state.board.vertices[forestHex.vertexIds[2]].building = {
      playerId: 'p2',
      type: 'settlement',
    };
    state.players[0].resources = EMPTY_RESOURCES();
    state.players[1].resources = EMPTY_RESOURCES();
    state.bank.lumber = 1;

    const res1 = applyAction(state, {
      type: 'ROLL_DICE',
      playerId: 'p1',
      forcedDice: [d1, d2],
    });
    expect(res1.state.players[0].resources.lumber).toBe(0);
    expect(res1.state.players[1].resources.lumber).toBe(0);
    expect(res1.state.bank.lumber).toBe(1);

    state.board.vertices[forestHex.vertexIds[2]].building = null;
    state.board.vertices[forestHex.vertexIds[0]].building = {
      playerId: 'p1',
      type: 'city',
    };
    const res2 = applyAction(state, {
      type: 'ROLL_DICE',
      playerId: 'p1',
      forcedDice: [d1, d2],
    });
    expect(res2.state.players[0].resources.lumber).toBe(1);
    expect(res2.state.bank.lumber).toBe(0);
  });
});

describe('rolling 7, discard, robber & friendly robber', () => {
  it('forces players over discardLimit to discard half, then move robber and steal', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.players[1].resources = { lumber: 4, brick: 4, wool: 1, grain: 0, ore: 0 };
    state.players[2].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };

    let res = applyAction(state, {
      type: 'ROLL_DICE',
      playerId: 'p1',
      forcedDice: [3, 4],
    });
    state = res.state;
    expect(state.phase).toBe('DISCARD');
    expect(state.players[1].mustDiscardCount).toBe(4);

    res = applyAction(state, {
      type: 'DISCARD',
      playerId: 'p2',
      resources: { lumber: 2, brick: 2, wool: 0, grain: 0, ore: 0 },
    });
    expect(res.error).toBeUndefined();
    state = res.state;
    expect(state.phase).toBe('MOVE_ROBBER');

    state = resolveRobberIfNeeded(state, 'p1');
    expect(state.phase).toBe('MAIN');
  });

  it('enters STEAL phase when 2+ stealable opponents touch robber hex', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    for (const v of Object.values(state.board.vertices)) v.building = null;
    const targetHex = Object.values(state.board.hexes).find((h) => !h.hasRobber)!;
    state.board.vertices[targetHex.vertexIds[0]].building = {
      playerId: 'p2',
      type: 'settlement',
    };
    state.board.vertices[targetHex.vertexIds[2]].building = {
      playerId: 'p3',
      type: 'settlement',
    };
    state.players[1].resources = { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 };
    state.players[2].resources = { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 };
    state.phase = 'MOVE_ROBBER';

    const res1 = applyAction(state, {
      type: 'MOVE_ROBBER',
      playerId: 'p1',
      hexId: targetHex.id,
    });
    expect(res1.state.phase).toBe('STEAL');
    expect(res1.state.stealCandidates).toEqual(expect.arrayContaining(['p2', 'p3']));

    const res2 = applyAction(res1.state, {
      type: 'STEAL_FROM',
      playerId: 'p1',
      targetPlayerId: 'p2',
    });
    expect(res2.error).toBeUndefined();
    expect(res2.state.phase).toBe('MAIN');
    expect(totalResources(res2.state.players[1].resources)).toBe(0);
  });

  it('respects friendlyRobber setting when opponents have < 3 visible VP', () => {
    let state = completeSetup(
      createInitialGameState(
        'g1',
        'ABCD',
        makeRoomPlayers(4),
        makeSettings({ friendlyRobber: true })
      )
    );
    state.phase = 'MOVE_ROBBER';
    const legal = getLegalActions(state, 'p1');
    const safeHexes = state.board.hexOrder.filter((hId) => {
      const h = state.board.hexes[hId];
      if (h.hasRobber) return false;
      return !h.vertexIds.some((vId) => {
        const b = state.board.vertices[vId].building;
        return b && b.playerId !== 'p1';
      });
    });
    if (safeHexes.length > 0) {
      expect(legal.legalRobberHexIds).toEqual(safeHexes);
    }
  });
});

describe('development cards & largest army', () => {
  it('pre-roll knight moves robber (and steals if needed) then returns to PRE_ROLL', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.turnNumber = 2;
    state.players[0].devCards.push({ id: 'k1', type: 'knight', boughtOnTurn: 1 });

    const res = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p1', cardId: 'k1' });
    expect(res.error).toBeUndefined();
    state = res.state;
    expect(state.phase).toBe('MOVE_ROBBER');
    expect(state.returnPhaseAfterRobber).toBe('PRE_ROLL');

    state = resolveRobberIfNeeded(state, 'p1');
    expect(state.phase).toBe('PRE_ROLL');
  });

  it('awards Largest Army at 3 knights and transfers only on strictly more', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.turnNumber = 5;
    state.players[0].playedKnights = 2;
    state.players[0].devCards.push({ id: 'k1', type: 'knight', boughtOnTurn: 1 });

    state = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p1', cardId: 'k1' }).state;
    expect(state.largestArmyHolder).toBe('p1');
    expect(state.players[0].hasLargestArmy).toBe(true);
    expect(state.players[0].visibleVP).toBe(4);

    state = resolveRobberIfNeeded(state, 'p1');
    state = applyAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [2, 3] }).state;
    state = applyAction(state, { type: 'END_TURN', playerId: 'p1' }).state;

    // p2 plays 3rd knight (tie -> p1 keeps Largest Army)
    state.players[1].playedKnights = 2;
    state.players[1].devCards.push({ id: 'k2', type: 'knight', boughtOnTurn: 1 });
    state.players[1].devCards.push({ id: 'k3', type: 'knight', boughtOnTurn: 1 });

    state = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p2', cardId: 'k2' }).state;
    expect(state.largestArmyHolder).toBe('p1');
    state = resolveRobberIfNeeded(state, 'p2');
    state = applyAction(state, { type: 'ROLL_DICE', playerId: 'p2', forcedDice: [2, 3] }).state;
    state = applyAction(state, { type: 'END_TURN', playerId: 'p2' }).state;

    // Simulate next turn for p2 playing 4th knight -> steals Largest Army
    state.activePlayerId = 'p2';
    state.phase = 'MAIN';
    state.playedDevCardThisTurn = false;
    state = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p2', cardId: 'k3' }).state;
    expect(state.largestArmyHolder).toBe('p2');
    expect(state.players[0].hasLargestArmy).toBe(false);
    expect(state.players[1].hasLargestArmy).toBe(true);
    expect(state.players[1].visibleVP).toBe(4);
  });

  it('prevents playing card bought on same turn or playing 2 non-VP cards in 1 turn', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state = applyAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [2, 3] }).state;
    state.players[0].resources = { lumber: 0, brick: 0, wool: 2, grain: 2, ore: 2 };
    state.devDeck = ['knight', 'yearOfPlenty'];
    state.players[0].devCards.push({ id: 'old_yop', type: 'yearOfPlenty', boughtOnTurn: 0 });

    state = applyAction(state, { type: 'BUY_DEV_CARD', playerId: 'p1' }).state;
    const boughtCard = state.players[0].devCards.find((c) => c.id !== 'old_yop')!;
    const resSameTurn = applyAction(state, {
      type: 'PLAY_DEV_CARD',
      playerId: 'p1',
      cardId: boughtCard.id,
    });
    expect(resSameTurn.error).toBeDefined();

    // Play old_yop, then cannot play another dev card this turn
    state = applyAction(state, {
      type: 'PLAY_DEV_CARD',
      playerId: 'p1',
      cardId: 'old_yop',
    }).state;
    state = applyAction(state, {
      type: 'SELECT_YEAR_OF_PLENTY',
      playerId: 'p1',
      resources: ['lumber', 'brick'],
    }).state;
    expect(state.playedDevCardThisTurn).toBe(true);
    expect(getLegalActions(state, 'p1').playableDevCardIds).toEqual([]);
  });

  it('executes Year of Plenty, Monopoly, and Road Building', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.turnNumber = 3;
    state.phase = 'MAIN';
    state.players[0].resources = EMPTY_RESOURCES();
    state.players[1].resources = { lumber: 3, brick: 0, wool: 0, grain: 0, ore: 0 };
    state.players[2].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };
    state.players[3].resources = EMPTY_RESOURCES();
    state.players[0].devCards = [
      { id: 'yop', type: 'yearOfPlenty', boughtOnTurn: 1 },
      { id: 'mono', type: 'monopoly', boughtOnTurn: 1 },
      { id: 'rb', type: 'roadBuilding', boughtOnTurn: 1 },
    ];

    state = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p1', cardId: 'yop' }).state;
    expect(state.phase).toBe('YEAR_OF_PLENTY');
    state = applyAction(state, {
      type: 'SELECT_YEAR_OF_PLENTY',
      playerId: 'p1',
      resources: ['ore', 'grain'],
    }).state;
    expect(state.phase).toBe('MAIN');
    expect(state.players[0].resources.ore).toBe(1);
    expect(state.players[0].resources.grain).toBe(1);

    state.playedDevCardThisTurn = false;
    state = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p1', cardId: 'mono' }).state;
    expect(state.phase).toBe('MONOPOLY');
    state = applyAction(state, {
      type: 'SELECT_MONOPOLY',
      playerId: 'p1',
      resource: 'lumber',
    }).state;
    expect(state.players[0].resources.lumber).toBe(5);
    expect(state.players[1].resources.lumber).toBe(0);
    expect(state.players[2].resources.lumber).toBe(0);

    state.playedDevCardThisTurn = false;
    state = applyAction(state, { type: 'PLAY_DEV_CARD', playerId: 'p1', cardId: 'rb' }).state;
    expect(state.phase).toBe('ROAD_BUILDING');
    const e1 = getLegalActions(state, 'p1').legalRoadEdgeIds[0];
    state = applyAction(state, { type: 'BUILD_ROAD', playerId: 'p1', edgeId: e1 }).state;
    const e2 = getLegalActions(state, 'p1').legalRoadEdgeIds[0];
    state = applyAction(state, { type: 'BUILD_ROAD', playerId: 'p1', edgeId: e2 }).state;
    expect(state.phase).toBe('MAIN');
  });
});

describe('longestRoad DFS, loops & splits', () => {
  it('computes simple chain, 6-edge loop, and opponent settlement split', () => {
    const state = createInitialGameState('g1', 'ABCD', makeRoomPlayers(2), makeSettings());
    const hex = state.board.hexes[state.board.hexOrder[0]];

    for (const eId of hex.edgeIds) {
      state.board.edges[eId].road = { playerId: 'p1' };
    }
    expect(computeLongestRoadForPlayer(state.board, 'p1')).toBe(6);

    recalculateLongestRoad(state);
    expect(state.longestRoadHolder).toBe('p1');
    expect(state.players[0].visibleVP).toBe(2);

    state.board.vertices[hex.vertexIds[0]].building = {
      playerId: 'p2',
      type: 'settlement',
    };
    state.board.vertices[hex.vertexIds[3]].building = {
      playerId: 'p2',
      type: 'settlement',
    };
    expect(computeLongestRoadForPlayer(state.board, 'p1')).toBe(3);

    recalculateLongestRoad(state);
    expect(state.longestRoadHolder).toBeNull();
    expect(state.players[0].visibleVP).toBe(0);
  });

  it('requires strictly greater than current holder to steal Longest Road', () => {
    const state = createInitialGameState('g1', 'ABCD', makeRoomPlayers(2), makeSettings());
    // Give p1 5 connected edges around hex[0]
    const hex0 = state.board.hexes[state.board.hexOrder[0]];
    for (let i = 0; i < 5; i++) {
      state.board.edges[hex0.edgeIds[i]].road = { playerId: 'p1' };
    }
    recalculateLongestRoad(state);
    expect(state.longestRoadHolder).toBe('p1');

    // Give p2 5 connected edges around hex[18] (far away) -> tie, p1 keeps it
    const hexLast = state.board.hexes[state.board.hexOrder[18]];
    for (let i = 0; i < 5; i++) {
      state.board.edges[hexLast.edgeIds[i]].road = { playerId: 'p2' };
    }
    recalculateLongestRoad(state);
    expect(state.longestRoadHolder).toBe('p1');

    // Give p2 6th edge -> strictly greater, steals Longest Road
    state.board.edges[hexLast.edgeIds[5]].road = { playerId: 'p2' };
    recalculateLongestRoad(state);
    expect(state.longestRoadHolder).toBe('p2');
    expect(state.players[0].hasLongestRoad).toBe(false);
    expect(state.players[1].hasLongestRoad).toBe(true);
  });
});

describe('ports, bank trade, player trade & counter-offers', () => {
  it('computes 4:1, 3:1, and 2:1 port ratios and executes bank trade', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.phase = 'MAIN';
    for (const v of Object.values(state.board.vertices)) v.building = null;

    expect(getBestTradeRatio(state, 'p1', 'ore')).toBe(4);

    const threeToOne = state.board.harbors.find((h) => h.type === '3:1')!;
    state.board.vertices[threeToOne.vertexIds[0]].building = {
      playerId: 'p1',
      type: 'settlement',
    };
    expect(getBestTradeRatio(state, 'p1', 'ore')).toBe(3);

    const orePort = state.board.harbors.find((h) => h.type === 'ore')!;
    state.board.vertices[orePort.vertexIds[0]].building = {
      playerId: 'p1',
      type: 'settlement',
    };
    expect(getBestTradeRatio(state, 'p1', 'ore')).toBe(2);

    state.players[0].resources = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 4 };
    const res = applyAction(state, {
      type: 'BANK_TRADE',
      playerId: 'p1',
      give: 'ore',
      giveAmount: 4,
      receive: 'grain',
    });
    expect(res.error).toBeUndefined();
    expect(res.state.players[0].resources.ore).toBe(0);
    expect(res.state.players[0].resources.grain).toBe(2);
    expect(res.state.logs.at(-1)?.exchange).toEqual({ give: { ore: 4 }, receive: { grain: 2 } });
  });

  it('handles player trade offer, accept, confirm, counter-offer, and cancel', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.phase = 'MAIN';
    state.players[0].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };
    state.players[1].resources = { lumber: 0, brick: 2, wool: 0, grain: 0, ore: 0 };

    state = applyAction(state, {
      type: 'CREATE_TRADE_OFFER',
      playerId: 'p1',
      give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
      targetPlayerIds: ['p2'],
    }).state;
    const tradeId = state.activeTrades[0].id;

    state = applyAction(state, {
      type: 'RESPOND_TRADE',
      playerId: 'p2',
      tradeId,
      response: 'accepted',
    }).state;

    state = applyAction(state, {
      type: 'CONFIRM_TRADE',
      playerId: 'p1',
      tradeId,
      acceptedByPlayerId: 'p2',
    }).state;

    expect(state.activeTrades[0].status).toBe('completed');
    expect(state.players[0].resources.lumber).toBe(1);
    expect(state.players[0].resources.brick).toBe(1);
    expect(state.players[1].resources.lumber).toBe(1);
    expect(state.players[1].resources.brick).toBe(1);
    expect(state.logs.at(-1)?.exchange).toEqual({
      give: state.activeTrades[0].give,
      receive: state.activeTrades[0].want,
      partnerId: 'p2',
    });

    const newOffer = applyAction(state, {
      type: 'CREATE_TRADE_OFFER',
      playerId: 'p1',
      give: { ...EMPTY_RESOURCES(), lumber: 1 },
      want: { ...EMPTY_RESOURCES(), brick: 1 },
      targetPlayerIds: ['p2'],
    });
    expect(newOffer.error).toBeUndefined();
    const originalId = newOffer.state.activeTrades[1].id;
    const counter = applyAction(newOffer.state, {
      type: 'CREATE_TRADE_OFFER',
      playerId: 'p2',
      give: { ...EMPTY_RESOURCES(), brick: 1 },
      want: { ...EMPTY_RESOURCES(), lumber: 1 },
      targetPlayerIds: ['p1'],
      counterOfId: originalId,
    });
    expect(counter.error).toBeUndefined();
    expect(counter.state.activeTrades[1].status).toBe('cancelled');
    const counterOffer = counter.state.activeTrades[2];
    expect(counterOffer.counterOfId).toBe(originalId);
    expect(counterOffer.targetPlayerIds).toEqual(['p1']);

    const cancelled = applyAction(counter.state, {
      type: 'CANCEL_TRADE',
      playerId: 'p2',
      tradeId: counterOffer.id,
    });
    expect(cancelled.state.activeTrades[2].status).toBe('cancelled');
  });

  it('only publishes resource availability and rejects an unavailable request', () => {
    const state = completeSetup(createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings()));
    state.phase = 'MAIN';
    for (const player of state.players) player.resources = EMPTY_RESOURCES();
    Object.assign(state.players[0].resources, { lumber: 2, ore: 1 });
    state.players[1].resources.brick = 3;
    state.players[2].connected = false;
    state.players[2].resources.ore = 2;

    expect(toClientGameState(state, 'p1').availableTradeResources).toEqual(['brick']);
    const unavailable = applyAction(state, {
      type: 'CREATE_TRADE_OFFER',
      playerId: 'p1',
      give: { ...EMPTY_RESOURCES(), lumber: 1 },
      want: { ...EMPTY_RESOURCES(), ore: 1 },
      targetPlayerIds: null,
    });
    expect(unavailable.error).toMatch(/No other/);
    expect(unavailable.state.activeTrades).toHaveLength(0);

    state.players[1].resources.ore = 1;
    expect(toClientGameState(state, 'p1').availableTradeResources).toEqual(['brick', 'ore']);
  });

  it('auto-declines recipients with insufficient cards and closes previously accepted offers when stock changes', () => {
    let state = completeSetup(createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings()));
    state.phase = 'MAIN';
    for (const player of state.players) player.resources = EMPTY_RESOURCES();
    state.players[0].resources.lumber = 3;
    state.players[1].resources.brick = 1;
    state.players[2].resources.brick = 3;
    const offer = {
      type: 'CREATE_TRADE_OFFER' as const,
      playerId: 'p1',
      give: { ...EMPTY_RESOURCES(), lumber: 1 },
      want: { ...EMPTY_RESOURCES(), brick: 2 },
      targetPlayerIds: null,
    };

    state = applyAction(state, offer).state;
    state = applyAction(state, offer).state;
    const [first, second] = state.activeTrades;
    expect(first.responses).toEqual({ p2: 'declined', p3: 'pending', p4: 'declined' });
    expect(first.autoDeclinedPlayerIds).toEqual(['p2', 'p4']);
    expect(toClientGameState(state, 'p2').activeTrades[0].autoDeclinedPlayerIds).toEqual(['p2']);
    expect(toClientGameState(state, 'p3').activeTrades[0].autoDeclinedPlayerIds).toBeUndefined();
    for (const trade of [first, second]) {
      state = applyAction(state, { type: 'RESPOND_TRADE', playerId: 'p3', tradeId: trade.id, response: 'accepted' }).state;
    }
    const completed = applyAction(state, { type: 'CONFIRM_TRADE', playerId: 'p1', tradeId: second.id, acceptedByPlayerId: 'p3' });
    expect(completed.error).toBeUndefined();
    expect(completed.state.activeTrades[1].status).toBe('completed');
    expect(completed.state.activeTrades[0].status).toBe('cancelled');
    expect(completed.state.activeTrades[0].responses.p3).toBe('declined');
    expect(completed.state.activeTrades[0].declinedOnTurn).toBe(state.turnNumber);
    expect(completed.state.logs.at(-1)?.message).toMatch(/no recipient/i);

    const tooLarge = applyAction(completed.state, { ...offer, want: { ...EMPTY_RESOURCES(), brick: 2 } });
    expect(tooLarge.state.activeTrades.at(-1)?.status).toBe('cancelled');
    expect(toClientGameState(tooLarge.state, 'p4').activeTrades.at(-1)).toMatchObject({
      status: 'cancelled', declinedOnTurn: state.turnNumber, autoDeclinedPlayerIds: ['p4'],
    });
  });

  it.each(['open', 'auto-declined', 'countered'] as const)(
    'lets a recipient offer different cards after an automatic decline when the original is %s',
    (originalStatus) => {
      let state = completeSetup(createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings()));
      state.phase = 'MAIN';
      for (const player of state.players) player.resources = EMPTY_RESOURCES();
      state.players[0].resources.lumber = 2;
      state.players[1].resources.wool = 1;
      state.players[2].resources.brick = originalStatus === 'auto-declined' ? 1 : 2;

      const proposed = applyAction(state, {
        type: 'CREATE_TRADE_OFFER',
        playerId: 'p1',
        give: { ...EMPTY_RESOURCES(), lumber: 1 },
        want: { ...EMPTY_RESOURCES(), brick: 2 },
        targetPlayerIds: ['p2', 'p3'],
      });
      expect(proposed.error).toBeUndefined();
      state = proposed.state;
      const original = state.activeTrades[0];
      expect(original.responses.p2).toBe('declined');
      expect(applyAction(state, {
        type: 'RESPOND_TRADE', playerId: 'p2', tradeId: original.id, response: 'accepted',
      }).error).toBeDefined();

      if (originalStatus === 'countered') {
        const firstCounter = applyAction(state, {
          type: 'CREATE_TRADE_OFFER',
          playerId: 'p3',
          give: { ...EMPTY_RESOURCES(), brick: 1 },
          want: { ...EMPTY_RESOURCES(), lumber: 1 },
          targetPlayerIds: null,
          counterOfId: original.id,
        });
        expect(firstCounter.error).toBeUndefined();
        state = firstCounter.state;
      }
      expect(state.activeTrades[0].status).toBe(originalStatus === 'open' ? 'open' : 'cancelled');

      const counter = {
        type: 'CREATE_TRADE_OFFER' as const,
        playerId: 'p2',
        give: { ...EMPTY_RESOURCES(), wool: 1 },
        want: { ...EMPTY_RESOURCES(), lumber: 1 },
        targetPlayerIds: null,
        counterOfId: original.id,
      };
      expect(applyAction(state, { ...counter, playerId: 'p4' }).error).toMatch(/no longer be countered/);
      expect(applyAction(state, { ...counter, give: { ...EMPTY_RESOURCES(), brick: 1 } }).error)
        .toMatch(/insufficient resources/iu);
      const sent = applyAction(state, counter);
      expect(sent.error).toBeUndefined();
      const reply = sent.state.activeTrades.at(-1)!;
      expect(reply).toMatchObject({ counterOfId: original.id, targetPlayerIds: ['p1'], status: 'open' });
      expect(applyAction(sent.state, counter).error).toMatch(/no longer be countered/);

      const accepted = applyAction(sent.state, {
        type: 'RESPOND_TRADE', playerId: 'p1', tradeId: reply.id, response: 'accepted',
      });
      expect(accepted.error).toBeUndefined();
      const confirmed = applyAction(accepted.state, {
        type: 'CONFIRM_TRADE', playerId: 'p2', tradeId: reply.id, acceptedByPlayerId: 'p1',
      });
      expect(confirmed.error).toBeUndefined();
      expect(confirmed.state.players[1].resources.lumber).toBe(1);
      expect(confirmed.state.players[0].resources.wool).toBe(1);
    },
  );

  it('END_TURN advances turnNumber, resets playedDevCardThisTurn, and cancels open trades', () => {
    let state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state = applyAction(state, { type: 'ROLL_DICE', playerId: 'p1', forcedDice: [2, 3] }).state;
    state.playedDevCardThisTurn = true;
    state.players[0].resources = { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 };
    state.players[1].resources.brick = 1;
    state = applyAction(state, {
      type: 'CREATE_TRADE_OFFER',
      playerId: 'p1',
      give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
      targetPlayerIds: null,
    }).state;

    state = applyAction(state, { type: 'END_TURN', playerId: 'p1' }).state;
    expect(state.activePlayerId).toBe('p2');
    expect(state.turnNumber).toBe(2);
    expect(state.phase).toBe('PRE_ROLL');
    expect(state.playedDevCardThisTurn).toBe(false);
    expect(state.activeTrades[0].status).toBe('cancelled');
  });
});

describe('privacy sanitization & victory trigger', () => {
  it('hides other players resources, devCards, and hiddenVP in toClientGameState', () => {
    const state = completeSetup(
      createInitialGameState('g1', 'ABCD', makeRoomPlayers(4), makeSettings())
    );
    state.players[0].devCards.push({ id: 'vp1', type: 'victoryPoint', boughtOnTurn: 1 });
    state.players[0].hiddenVP = 1;
    state.players[1].resources = { lumber: 3, brick: 2, wool: 0, grain: 0, ore: 0 };
    state.players[1].hiddenVP = 2;

    const clientP1 = toClientGameState(state, 'p1');
    expect(clientP1.myPlayerId).toBe('p1');
    expect(clientP1.myHiddenVP).toBe(1);
    expect(clientP1.myDevCards).toHaveLength(1);
    const pubP2 = clientP1.players.find((p) => p.id === 'p2')!;
    expect(pubP2.resourceCount).toBe(5);
    expect((pubP2 as unknown as Record<string, unknown>).resources).toBeUndefined();
    expect((pubP2 as unknown as Record<string, unknown>).hiddenVP).toBeUndefined();
  });

  it('triggers GAME_OVER when active player reaches vpToWin including hiddenVP', () => {
    let state = completeSetup(
      createInitialGameState(
        'g1',
        'ABCD',
        makeRoomPlayers(4),
        makeSettings({ vpToWin: 10 })
      )
    );
    state.phase = 'MAIN';
    state.players[0].visibleVP = 8;
    state.players[0].hiddenVP = 1;
    state.players[0].resources = { lumber: 0, brick: 0, wool: 1, grain: 1, ore: 1 };
    state.devDeck = ['victoryPoint'];

    const res = applyAction(state, { type: 'BUY_DEV_CARD', playerId: 'p1' });
    expect(res.error).toBeUndefined();
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.winnerId).toBe('p1');
    expect(res.state.logs.some((l) => l.type === 'win')).toBe(true);
  });
});
