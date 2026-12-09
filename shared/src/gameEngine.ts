import { MAPS } from './maps.js';
import { generateBoard, shuffleArray } from './boardGenerator.js';
import {
  BUILD_COSTS,
  EMPTY_RESOURCES,
  INITIAL_PIECES,
  RESOURCES,
  TERRAIN_TO_RESOURCE,
  TURN_SPEED_SECONDS,
} from './constants.js';
import { recalculateLongestRoad } from './longestRoad.js';
import type {
  ClientGameState,
  DevCardInstance,
  DevCardType,
  GameAction,
  GameSettings,
  GameState,
  LegalActions,
  LogEntry,
  PlayerState,
  PublicPlayerState,
  ResourceMap,
  ResourceType,
  RoomPlayer,
  TradeOffer,
} from './types.js';

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

export function totalResources(map: ResourceMap): number {
  return map.lumber + map.brick + map.wool + map.grain + map.ore;
}

export function canAfford(resources: ResourceMap, cost: ResourceMap): boolean {
  return (
    resources.lumber >= cost.lumber &&
    resources.brick >= cost.brick &&
    resources.wool >= cost.wool &&
    resources.grain >= cost.grain &&
    resources.ore >= cost.ore
  );
}

function tradeRecipients(state: GameState, playerId: string) {
  return state.players.filter((player) => player.id !== playerId && (player.isBot || player.connected));
}

function availableTradeResources(state: GameState, playerId: string): ResourceType[] {
  const recipients = tradeRecipients(state, playerId);
  return RESOURCES.filter((resource) => recipients.some((player) => player.resources[resource] > 0));
}

export function canCounterTrade(
  state: Pick<GameState, 'activeTrades' | 'phase' | 'turnNumber'>,
  offer: TradeOffer,
  playerId: string
): boolean {
  if (state.phase !== 'MAIN' || offer.fromPlayerId === playerId) return false;

  const response = offer.responses[playerId];
  const autoDeclined = response === 'declined' && offer.autoDeclinedPlayerIds?.includes(playerId);
  const canRespond = offer.status === 'open' && response === 'pending';
  const canNegotiateAfterDecline = autoDeclined && (offer.status === 'open' ||
    (offer.status === 'cancelled' && offer.declinedOnTurn === state.turnNumber));
  if (!canRespond && !canNegotiateAfterDecline) return false;

  return !state.activeTrades.some((trade) =>
    trade.counterOfId === offer.id && trade.fromPlayerId === playerId && trade.status !== 'cancelled'
  );
}

export function getBestTradeRatio(
  state: GameState | ClientGameState,
  playerId: string,
  resource: ResourceType
): number {
  let best = 4;
  for (const vertex of Object.values(state.board.vertices)) {
    if (vertex.building?.playerId === playerId && vertex.port !== null) {
      if (vertex.port === resource) {
        return 2;
      }
      if (vertex.port === '3:1') {
        best = Math.min(best, 3);
      }
    }
  }
  return best;
}

function createBalancedDiceDeck(): number[] {
  const deck: number[] = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      deck.push(d1 + d2);
    }
  }
  return shuffleArray(deck);
}

function dicePairForSum(sum: number): [number, number] {
  const pairs: Array<[number, number]> = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    const d2 = sum - d1;
    if (d2 >= 1 && d2 <= 6) {
      pairs.push([d1, d2]);
    }
  }
  return pairs[Math.floor(Math.random() * pairs.length)];
}

function createDevDeck(mapType: GameSettings['mapType']): DevCardType[] {
  const size = MAPS[mapType].landHexes;
  const counts: Record<DevCardType, number> =
    size >= 30
      ? { knight: 20, victoryPoint: 5, roadBuilding: 3, yearOfPlenty: 3, monopoly: 3 }
      : { knight: 14, victoryPoint: 5, roadBuilding: 2, yearOfPlenty: 2, monopoly: 2 };

  const deck: DevCardType[] = [];
  for (const [type, count] of Object.entries(counts) as Array<[DevCardType, number]>) {
    const stock = size > 30 ? Math.round(count * (1 + (size - 30) / 120)) : count;
    for (let i = 0; i < stock; i++) {
      deck.push(type);
    }
  }
  return shuffleArray(deck);
}

function createInitialBank(mapType: GameSettings['mapType']): ResourceMap {
  const size = MAPS[mapType].landHexes;
  const perResource = size >= 30 ? 24 + (size - 30) / 5 : 19;
  return {
    lumber: perResource,
    brick: perResource,
    wool: perResource,
    grain: perResource,
    ore: perResource,
  };
}

function computeDeadline(settings: GameSettings): number | null {
  const secs = TURN_SPEED_SECONDS[settings.turnSpeed];
  return secs > 0 ? Date.now() + secs * 1000 : null;
}

function addLog(
  state: GameState,
  type: LogEntry['type'],
  message: string,
  playerId?: string,
  extra?: Partial<LogEntry>
): void {
  state.logs.push({
    id: nextId('log'),
    timestamp: Date.now(),
    type,
    playerId,
    message,
    ...extra,
  });
  if (state.logs.length > 200) {
    state.logs = state.logs.slice(-200);
  }
}

export function createInitialGameState(
  gameId: string,
  roomCode: string,
  roomPlayers: RoomPlayer[],
  settings: GameSettings
): GameState {
  const board = generateBoard(settings.mapType, settings.boardLayout);
  const playerOrder = roomPlayers.map((p) => p.id);
  const setupOrder = [...playerOrder, ...[...playerOrder].reverse()];

  const players: PlayerState[] = roomPlayers.map((rp) => ({
    id: rp.id,
    name: rp.name,
    avatar: rp.avatar,
    color: rp.color,
    isBot: rp.isBot,
    botDifficulty: rp.botDifficulty,
    connected: rp.connected,
    resources: EMPTY_RESOURCES(),
    devCards: [],
    playedKnights: 0,
    longestRoadLength: 0,
    visibleVP: 0,
    hiddenVP: 0,
    hasLongestRoad: false,
    hasLargestArmy: false,
    piecesRemaining: { ...INITIAL_PIECES },
    mustDiscardCount: 0,
    hasDiscarded: true,
  }));

  const resourcesGainedByPlayer: Record<string, ResourceMap> = {};
  const resourcesRobbedByPlayer: Record<string, number> = {};
  const tradesCompletedByPlayer: Record<string, number> = {};
  const devCardsBoughtByPlayer: Record<string, number> = {};

  for (const p of players) {
    resourcesGainedByPlayer[p.id] = EMPTY_RESOURCES();
    resourcesRobbedByPlayer[p.id] = 0;
    tradesCompletedByPlayer[p.id] = 0;
    devCardsBoughtByPlayer[p.id] = 0;
  }

  const diceCounts: Record<number, number> = {};
  for (let n = 2; n <= 12; n++) {
    diceCounts[n] = 0;
  }

  const state: GameState = {
    gameId,
    roomCode,
    settings: { ...settings },
    board,
    players,
    playerOrder,
    setupOrder,
    setupIndex: 0,
    lastSetupSettlementVertexId: null,
    phase: 'SETUP_SETTLEMENT_1',
    returnPhaseAfterRobber: 'MAIN',
    returnPhaseAfterDev: 'MAIN',
    activePlayerId: setupOrder[0],
    turnNumber: 1,
    turnDeadline: computeDeadline(settings),
    lastDice: null,
    lastRollEvents: [],
    balancedDiceDeck: createBalancedDiceDeck(),
    bank: createInitialBank(settings.mapType),
    devDeck: createDevDeck(settings.mapType),
    activeTrades: [],
    stealCandidates: [],
    roadBuildingRemaining: 0,
    playedDevCardThisTurn: false,
    longestRoadHolder: null,
    largestArmyHolder: null,
    winnerId: null,
    logs: [],
    stats: {
      diceCounts,
      totalRolls: 0,
      resourcesGainedByPlayer,
      resourcesRobbedByPlayer,
      tradesCompletedByPlayer,
      devCardsBoughtByPlayer,
      turnsElapsed: 0,
    },
  };

  addLog(state, 'system', 'Game started! Place your initial settlements.');
  return state;
}

function getAllTradeRatios(
  state: GameState,
  playerId: string
): Record<ResourceType, number> {
  return {
    lumber: getBestTradeRatio(state, playerId, 'lumber'),
    brick: getBestTradeRatio(state, playerId, 'brick'),
    wool: getBestTradeRatio(state, playerId, 'wool'),
    grain: getBestTradeRatio(state, playerId, 'grain'),
    ore: getBestTradeRatio(state, playerId, 'ore'),
  };
}

function passesDistanceRule(state: GameState, vertexId: string): boolean {
  const vertex = state.board.vertices[vertexId];
  if (!vertex || vertex.building !== null) return false;
  for (const adjId of vertex.adjacentVertexIds) {
    if (state.board.vertices[adjId]?.building !== null) {
      return false;
    }
  }
  return true;
}

function isLegalRoadEdge(state: GameState, playerId: string, edgeId: string): boolean {
  const edge = state.board.edges[edgeId];
  if (!edge || edge.road !== null) return false;

  for (const vId of edge.vertexIds) {
    const vertex = state.board.vertices[vId];
    if (!vertex) continue;
    if (vertex.building?.playerId === playerId) {
      return true;
    }
    // Can connect through an empty vertex (not blocked by an opponent's building)
    if (vertex.building === null) {
      for (const adjEdgeId of vertex.edgeIds) {
        if (adjEdgeId !== edgeId && state.board.edges[adjEdgeId]?.road?.playerId === playerId) {
          return true;
        }
      }
    }
  }
  return false;
}

function getLegalRobberHexIds(state: GameState, playerId: string): string[] {
  const nonCurrentHexIds = state.board.hexOrder.filter(
    (hId) => !state.board.hexes[hId].hasRobber
  );

  if (!state.settings.friendlyRobber) {
    return nonCurrentHexIds;
  }

  const playerVP = new Map<string, number>();
  for (const p of state.players) {
    playerVP.set(p.id, p.visibleVP);
  }

  const friendlyFiltered = nonCurrentHexIds.filter((hId) => {
    const hex = state.board.hexes[hId];
    for (const vId of hex.vertexIds) {
      const b = state.board.vertices[vId]?.building;
      if (b && b.playerId !== playerId) {
        if ((playerVP.get(b.playerId) ?? 0) < 3) {
          return false;
        }
      }
    }
    return true;
  });

  return friendlyFiltered.length > 0 ? friendlyFiltered : nonCurrentHexIds;
}

export function getLegalActions(state: GameState, playerId: string): LegalActions {
  const tradeRatios = getAllTradeRatios(state, playerId);
  const empty: LegalActions = {
    canRoll: false,
    canEndTurn: false,
    canBuyDevCard: false,
    canTrade: false,
    legalSettlementVertexIds: [],
    legalRoadEdgeIds: [],
    legalCityVertexIds: [],
    legalRobberHexIds: [],
    playableDevCardIds: [],
    tradeRatios,
  };

  if (state.phase === 'GAME_OVER' || playerId !== state.activePlayerId) {
    return empty;
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) return empty;

  const playableDevCards = () =>
    state.playedDevCardThisTurn
      ? []
      : player.devCards
          .filter((c) => c.type !== 'victoryPoint' && c.boughtOnTurn < state.turnNumber)
          .map((c) => c.id);

  switch (state.phase) {
    case 'SETUP_SETTLEMENT_1':
    case 'SETUP_SETTLEMENT_2': {
      empty.legalSettlementVertexIds = Object.keys(state.board.vertices).filter((vId) =>
        passesDistanceRule(state, vId)
      );
      return empty;
    }

    case 'SETUP_ROAD_1':
    case 'SETUP_ROAD_2': {
      const vId = state.lastSetupSettlementVertexId;
      if (vId && state.board.vertices[vId]) {
        empty.legalRoadEdgeIds = state.board.vertices[vId].edgeIds.filter(
          (eId) => state.board.edges[eId]?.road === null
        );
      }
      return empty;
    }

    case 'PRE_ROLL': {
      empty.canRoll = true;
      empty.playableDevCardIds = playableDevCards();
      return empty;
    }

    case 'MOVE_ROBBER': {
      empty.legalRobberHexIds = getLegalRobberHexIds(state, playerId);
      return empty;
    }

    case 'ROAD_BUILDING': {
      if (player.piecesRemaining.roads > 0) {
        empty.legalRoadEdgeIds = Object.keys(state.board.edges).filter((eId) =>
          isLegalRoadEdge(state, playerId, eId)
        );
      }
      return empty;
    }

    case 'MAIN': {
      empty.canEndTurn = true;
      empty.canTrade = true;
      empty.canBuyDevCard =
        state.devDeck.length > 0 && canAfford(player.resources, BUILD_COSTS.devCard);
      empty.playableDevCardIds = playableDevCards();

      if (
        player.piecesRemaining.roads > 0 &&
        canAfford(player.resources, BUILD_COSTS.road)
      ) {
        empty.legalRoadEdgeIds = Object.keys(state.board.edges).filter((eId) =>
          isLegalRoadEdge(state, playerId, eId)
        );
      }

      if (
        player.piecesRemaining.settlements > 0 &&
        canAfford(player.resources, BUILD_COSTS.settlement)
      ) {
        empty.legalSettlementVertexIds = Object.keys(state.board.vertices).filter(
          (vId) => {
            if (!passesDistanceRule(state, vId)) return false;
            return state.board.vertices[vId].edgeIds.some(
              (eId) => state.board.edges[eId]?.road?.playerId === playerId
            );
          }
        );
      }

      if (
        player.piecesRemaining.cities > 0 &&
        canAfford(player.resources, BUILD_COSTS.city)
      ) {
        empty.legalCityVertexIds = Object.keys(state.board.vertices).filter((vId) => {
          const b = state.board.vertices[vId].building;
          return b?.playerId === playerId && b.type === 'settlement';
        });
      }

      return empty;
    }

    default:
      return empty;
  }
}

function deductResources(from: ResourceMap, cost: ResourceMap): void {
  for (const r of RESOURCES) {
    from[r] -= cost[r];
  }
}

function addResources(to: ResourceMap, amount: ResourceMap): void {
  for (const r of RESOURCES) {
    to[r] += amount[r];
  }
}

function stealRandomResource(
  state: GameState,
  thief: PlayerState,
  victim: PlayerState
): ResourceType | null {
  const pool: ResourceType[] = [];
  for (const r of RESOURCES) {
    for (let i = 0; i < victim.resources[r]; i++) {
      pool.push(r);
    }
  }
  if (pool.length === 0) return null;

  const chosen = pool[Math.floor(Math.random() * pool.length)];
  victim.resources[chosen] -= 1;
  thief.resources[chosen] += 1;
  state.stats.resourcesRobbedByPlayer[thief.id] =
    (state.stats.resourcesRobbedByPlayer[thief.id] ?? 0) + 1;
  return chosen;
}

function updateLargestArmy(state: GameState): void {
  const active = state.players.find((p) => p.id === state.activePlayerId);
  if (!active || active.playedKnights < 3) return;

  if (!state.largestArmyHolder) {
    active.hasLargestArmy = true;
    active.visibleVP += 2;
    state.largestArmyHolder = active.id;
    addLog(state, 'award', `${active.name} claimed Largest Army (+2 VP)!`, active.id);
    return;
  }

  if (state.largestArmyHolder === active.id) return;

  const currentHolder = state.players.find((p) => p.id === state.largestArmyHolder);
  if (currentHolder && active.playedKnights > currentHolder.playedKnights) {
    currentHolder.hasLargestArmy = false;
    currentHolder.visibleVP = Math.max(0, currentHolder.visibleVP - 2);
    active.hasLargestArmy = true;
    active.visibleVP += 2;
    state.largestArmyHolder = active.id;
    addLog(
      state,
      'award',
      `${active.name} took Largest Army from ${currentHolder.name} (+2 VP)!`,
      active.id
    );
  }
}

function checkWin(state: GameState): boolean {
  const active = state.players.find((p) => p.id === state.activePlayerId);
  if (!active) return false;
  const totalVP = active.visibleVP + active.hiddenVP;
  if (totalVP >= state.settings.vpToWin) {
    state.phase = 'GAME_OVER';
    state.winnerId = active.id;
    state.turnDeadline = null;
    addLog(
      state,
      'win',
      `${active.name} wins the game with ${totalVP} Victory Points!`,
      active.id
    );
    return true;
  }
  return false;
}

function declineUnaffordableTrades(state: GameState): void {
  for (const offer of state.activeTrades) {
    if (offer.status !== 'open') continue;
    const proposer = state.players.find((player) => player.id === offer.fromPlayerId);
    if (!proposer || !canAfford(proposer.resources, offer.give)) {
      offer.status = 'cancelled';
      addLog(state, 'trade', 'A trade closed because the offered cards were no longer available.');
      continue;
    }

    let declined = false;
    for (const [playerId, response] of Object.entries(offer.responses)) {
      if (response === 'declined') continue;
      const recipient = state.players.find((player) => player.id === playerId);
      if (recipient && canAfford(recipient.resources, offer.want)) continue;
      offer.responses[playerId] = 'declined';
      (offer.autoDeclinedPlayerIds ??= []).push(playerId);
      declined = true;
    }
    if (declined && Object.values(offer.responses).every((response) => response === 'declined')) {
      offer.status = 'cancelled';
      offer.declinedOnTurn = state.turnNumber;
      addLog(state, 'trade', 'A trade was declined because no recipient had the requested cards.');
    }
  }
}

export function applyAction(
  state: GameState,
  action: GameAction
): { state: GameState; error?: string } {
  const result = applyGameAction(state, action);
  if (!result.error && result.state !== state) declineUnaffordableTrades(result.state);
  return result;
}

function applyGameAction(
  state: GameState,
  action: GameAction
): { state: GameState; error?: string } {
  if (state.phase === 'GAME_OVER') {
    return { state, error: 'Game is already over' };
  }

  const nextState: GameState = structuredClone(state);
  const player = nextState.players.find((p) => p.id === action.playerId);
  if (!player) {
    return { state, error: 'Unknown player' };
  }

  const legal = getLegalActions(nextState, action.playerId);

  switch (action.type) {
    case 'PLACE_SETTLEMENT': {
      if (
        nextState.phase !== 'SETUP_SETTLEMENT_1' &&
        nextState.phase !== 'SETUP_SETTLEMENT_2'
      ) {
        return { state, error: 'Not in setup settlement phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.legalSettlementVertexIds.includes(action.vertexId)) {
        return { state, error: 'Illegal settlement placement' };
      }

      const vertex = nextState.board.vertices[action.vertexId];
      vertex.building = { playerId: player.id, type: 'settlement' };
      player.piecesRemaining.settlements -= 1;
      player.visibleVP += 1;
      nextState.lastSetupSettlementVertexId = action.vertexId;

      if (nextState.phase === 'SETUP_SETTLEMENT_2') {
        const gained: Partial<ResourceMap> = {};
        for (const hexId of vertex.hexIds) {
          const hex = nextState.board.hexes[hexId];
          const res = TERRAIN_TO_RESOURCE[hex.terrain];
          if (res && nextState.bank[res] > 0) {
            nextState.bank[res] -= 1;
            player.resources[res] += 1;
            nextState.stats.resourcesGainedByPlayer[player.id][res] += 1;
            gained[res] = (gained[res] ?? 0) + 1;
          }
        }
        addLog(
          nextState,
          'build',
          `${player.name} placed their 2nd settlement.`,
          player.id,
          { resources: gained, piece: 'settlement' }
        );
        nextState.phase = 'SETUP_ROAD_2';
      } else {
        addLog(nextState, 'build', `${player.name} placed their 1st settlement.`, player.id, { piece: 'settlement' });
        nextState.phase = 'SETUP_ROAD_1';
      }
      return { state: nextState };
    }

    case 'PLACE_ROAD': {
      if (
        nextState.phase !== 'SETUP_ROAD_1' &&
        nextState.phase !== 'SETUP_ROAD_2'
      ) {
        return { state, error: 'Not in setup road phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.legalRoadEdgeIds.includes(action.edgeId)) {
        return { state, error: 'Illegal road placement' };
      }

      nextState.board.edges[action.edgeId].road = { playerId: player.id };
      player.piecesRemaining.roads -= 1;
      nextState.lastSetupSettlementVertexId = null;
      recalculateLongestRoad(nextState);

      addLog(nextState, 'build', `${player.name} placed a setup road.`, player.id, { piece: 'road' });

      nextState.setupIndex += 1;
      if (nextState.setupIndex < nextState.setupOrder.length) {
        nextState.activePlayerId = nextState.setupOrder[nextState.setupIndex];
        nextState.phase =
          nextState.setupIndex < nextState.playerOrder.length
            ? 'SETUP_SETTLEMENT_1'
            : 'SETUP_SETTLEMENT_2';
      } else {
        nextState.activePlayerId = nextState.playerOrder[0];
        nextState.phase = 'PRE_ROLL';
        addLog(nextState, 'system', 'Setup complete! Main game begins.');
      }
      nextState.turnDeadline = computeDeadline(nextState.settings);
      return { state: nextState };
    }

    case 'ROLL_DICE': {
      if (nextState.phase !== 'PRE_ROLL') {
        return { state, error: 'Cannot roll dice in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }

      let d1: number;
      let d2: number;

      if (action.forcedDice) {
        [d1, d2] = action.forcedDice;
      } else if (nextState.settings.balancedDice) {
        if (nextState.balancedDiceDeck.length <= 5) {
          nextState.balancedDiceDeck = createBalancedDiceDeck();
        }
        const sum = nextState.balancedDiceDeck.pop()!;
        [d1, d2] = dicePairForSum(sum);
      } else {
        d1 = Math.floor(Math.random() * 6) + 1;
        d2 = Math.floor(Math.random() * 6) + 1;
      }

      const sum = d1 + d2;
      nextState.lastDice = [d1, d2];
      nextState.lastRollEvents = [];
      nextState.stats.totalRolls += 1;
      nextState.stats.diceCounts[sum] = (nextState.stats.diceCounts[sum] ?? 0) + 1;

      const rollMessage = `${player.name} rolled ${sum} (${d1} + ${d2}).`;
      if (sum === 7) {
        addLog(nextState, 'roll', rollMessage, player.id, { dice: [d1, d2] });
        let anyMustDiscard = false;
        for (const p of nextState.players) {
          const total = totalResources(p.resources);
          if (total > nextState.settings.discardLimit) {
            p.mustDiscardCount = Math.floor(total / 2);
            p.hasDiscarded = false;
            anyMustDiscard = true;
          } else {
            p.mustDiscardCount = 0;
            p.hasDiscarded = true;
          }
        }
        nextState.returnPhaseAfterRobber = 'MAIN';
        nextState.phase = anyMustDiscard ? 'DISCARD' : 'MOVE_ROBBER';
        return { state: nextState };
      }

      // Distribute resources for non-7 roll
      const demands: Record<
        ResourceType,
        Array<{ playerId: string; hexId: string; amount: number }>
      > = {
        lumber: [],
        brick: [],
        wool: [],
        grain: [],
        ore: [],
      };

      for (const hexId of nextState.board.hexOrder) {
        const hex = nextState.board.hexes[hexId];
        if (hex.numberToken !== sum || hex.hasRobber) continue;
        const res = TERRAIN_TO_RESOURCE[hex.terrain];
        if (!res) continue;

        for (const vId of hex.vertexIds) {
          const b = nextState.board.vertices[vId]?.building;
          if (!b) continue;
          const amount = b.type === 'city' ? 2 : 1;
          demands[res].push({ playerId: b.playerId, hexId, amount });
        }
      }

      for (const res of RESOURCES) {
        const entries = demands[res];
        if (entries.length === 0) continue;

        const totalDemand = entries.reduce((acc, e) => acc + e.amount, 0);
        const distinctPlayers = new Set(entries.map((e) => e.playerId));
        const stock = nextState.bank[res];

        if (totalDemand <= stock) {
          for (const e of entries) {
            const p = nextState.players.find((pl) => pl.id === e.playerId)!;
            p.resources[res] += e.amount;
            nextState.bank[res] -= e.amount;
            nextState.stats.resourcesGainedByPlayer[p.id][res] += e.amount;
            nextState.lastRollEvents.push({
              playerId: p.id,
              hexId: e.hexId,
              resource: res,
              amount: e.amount,
            });
          }
        } else if (distinctPlayers.size === 1 && stock > 0) {
          // Single player owed more than bank has: receives whatever remains in bank
          const solePlayerId = entries[0].playerId;
          const p = nextState.players.find((pl) => pl.id === solePlayerId)!;
          p.resources[res] += stock;
          nextState.bank[res] = 0;
          nextState.stats.resourcesGainedByPlayer[p.id][res] += stock;
          nextState.lastRollEvents.push({
            playerId: p.id,
            hexId: entries[0].hexId,
            resource: res,
            amount: stock,
          });
        }
        // Else (>1 players owed and totalDemand > stock): nobody gets this resource
      }

      const production: Record<string, ResourceMap> = {};
      for (const event of nextState.lastRollEvents) {
        production[event.playerId] ??= EMPTY_RESOURCES();
        production[event.playerId][event.resource] += event.amount;
      }
      const blockedTerrain = Object.values(nextState.board.hexes)
        .find((hex) => hex.hasRobber && hex.numberToken === sum)?.terrain;
      addLog(nextState, 'roll', rollMessage, player.id, { dice: [d1, d2], production, blockedTerrain });
      nextState.phase = 'MAIN';
      return { state: nextState };
    }

    case 'DISCARD': {
      if (nextState.phase !== 'DISCARD') {
        return { state, error: 'Not in discard phase' };
      }
      if (player.hasDiscarded || player.mustDiscardCount <= 0) {
        return { state, error: 'You do not need to discard' };
      }
      for (const r of RESOURCES) {
        if (action.resources[r] < 0) {
          return { state, error: 'Invalid discard amount' };
        }
      }
      if (totalResources(action.resources) !== player.mustDiscardCount) {
        return {
          state,
          error: `Must discard exactly ${player.mustDiscardCount} cards`,
        };
      }
      if (!canAfford(player.resources, action.resources)) {
        return { state, error: 'Cannot discard resources you do not have' };
      }

      deductResources(player.resources, action.resources);
      addResources(nextState.bank, action.resources);
      player.mustDiscardCount = 0;
      player.hasDiscarded = true;

      addLog(nextState, 'robber', `${player.name} discarded cards.`, player.id, {
        resources: action.resources,
      });

      if (nextState.players.every((p) => p.hasDiscarded)) {
        nextState.phase = 'MOVE_ROBBER';
      }
      return { state: nextState };
    }

    case 'MOVE_ROBBER': {
      if (nextState.phase !== 'MOVE_ROBBER') {
        return { state, error: 'Not in move robber phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.legalRobberHexIds.includes(action.hexId)) {
        return { state, error: 'Illegal robber placement' };
      }

      for (const hId of nextState.board.hexOrder) {
        nextState.board.hexes[hId].hasRobber = hId === action.hexId;
      }

      const targetHex = nextState.board.hexes[action.hexId];
      const candidateSet = new Set<string>();
      for (const vId of targetHex.vertexIds) {
        const b = nextState.board.vertices[vId]?.building;
        if (b && b.playerId !== player.id) {
          const opp = nextState.players.find((p) => p.id === b.playerId);
          if (opp && totalResources(opp.resources) > 0) {
            candidateSet.add(opp.id);
          }
        }
      }

      const candidates = Array.from(candidateSet);
      addLog(nextState, 'robber', `${player.name} moved the Robber.`, player.id);

      if (candidates.length === 0) {
        nextState.stealCandidates = [];
        nextState.phase = nextState.returnPhaseAfterRobber;
      } else if (candidates.length === 1) {
        const victim = nextState.players.find((p) => p.id === candidates[0])!;
        stealRandomResource(nextState, player, victim);
        addLog(
          nextState,
          'robber',
          `${player.name} stole 1 resource from ${victim.name}.`,
          player.id
        );
        nextState.stealCandidates = [];
        nextState.phase = nextState.returnPhaseAfterRobber;
      } else {
        nextState.stealCandidates = candidates;
        nextState.phase = 'STEAL';
      }
      return { state: nextState };
    }

    case 'STEAL_FROM': {
      if (nextState.phase !== 'STEAL') {
        return { state, error: 'Not in steal phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!nextState.stealCandidates.includes(action.targetPlayerId)) {
        return { state, error: 'Invalid steal target' };
      }

      const victim = nextState.players.find((p) => p.id === action.targetPlayerId)!;
      stealRandomResource(nextState, player, victim);
      addLog(
        nextState,
        'robber',
        `${player.name} stole 1 resource from ${victim.name}.`,
        player.id
      );
      nextState.stealCandidates = [];
      nextState.phase = nextState.returnPhaseAfterRobber;
      return { state: nextState };
    }

    case 'BUILD_ROAD': {
      if (nextState.phase !== 'MAIN' && nextState.phase !== 'ROAD_BUILDING') {
        return { state, error: 'Cannot build road in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.legalRoadEdgeIds.includes(action.edgeId)) {
        return { state, error: 'Illegal road placement' };
      }

      if (nextState.phase === 'MAIN') {
        deductResources(player.resources, BUILD_COSTS.road);
        addResources(nextState.bank, BUILD_COSTS.road);
      }

      nextState.board.edges[action.edgeId].road = { playerId: player.id };
      player.piecesRemaining.roads -= 1;

      const lrChange = recalculateLongestRoad(nextState);
      addLog(nextState, 'build', `${player.name} built a road.`, player.id, { piece: 'road' });

      if (
        lrChange.newHolderId &&
        lrChange.newHolderId !== lrChange.previousHolderId
      ) {
        const holder = nextState.players.find((p) => p.id === lrChange.newHolderId)!;
        addLog(
          nextState,
          'award',
          `${holder.name} claimed Longest Road (+2 VP)!`,
          holder.id
        );
      }

      if (nextState.phase === 'ROAD_BUILDING') {
        nextState.roadBuildingRemaining -= 1;
        const moreRoads =
          nextState.roadBuildingRemaining > 0 &&
          player.piecesRemaining.roads > 0 &&
          getLegalActions(nextState, player.id).legalRoadEdgeIds.length > 0;
        if (!moreRoads) {
          nextState.roadBuildingRemaining = 0;
          nextState.phase = nextState.returnPhaseAfterDev;
        }
      }

      checkWin(nextState);
      return { state: nextState };
    }

    case 'BUILD_SETTLEMENT': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot build settlement in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.legalSettlementVertexIds.includes(action.vertexId)) {
        return { state, error: 'Illegal settlement placement' };
      }

      deductResources(player.resources, BUILD_COSTS.settlement);
      addResources(nextState.bank, BUILD_COSTS.settlement);

      nextState.board.vertices[action.vertexId].building = {
        playerId: player.id,
        type: 'settlement',
      };
      player.piecesRemaining.settlements -= 1;
      player.visibleVP += 1;

      const lrChange = recalculateLongestRoad(nextState);
      addLog(nextState, 'build', `${player.name} built a settlement.`, player.id, { piece: 'settlement' });
      if (
        lrChange.newHolderId &&
        lrChange.newHolderId !== lrChange.previousHolderId
      ) {
        const holder = nextState.players.find((p) => p.id === lrChange.newHolderId)!;
        addLog(
          nextState,
          'award',
          `${holder.name} claimed Longest Road (+2 VP)!`,
          holder.id
        );
      }

      checkWin(nextState);
      return { state: nextState };
    }

    case 'UPGRADE_CITY': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot upgrade city in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.legalCityVertexIds.includes(action.vertexId)) {
        return { state, error: 'Illegal city upgrade' };
      }

      deductResources(player.resources, BUILD_COSTS.city);
      addResources(nextState.bank, BUILD_COSTS.city);

      nextState.board.vertices[action.vertexId].building = {
        playerId: player.id,
        type: 'city',
      };
      player.piecesRemaining.cities -= 1;
      player.piecesRemaining.settlements += 1;
      player.visibleVP += 1;

      addLog(nextState, 'build', `${player.name} upgraded to a city.`, player.id, { piece: 'city' });
      checkWin(nextState);
      return { state: nextState };
    }

    case 'BUY_DEV_CARD': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot buy development card in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!legal.canBuyDevCard) {
        return { state, error: 'Cannot afford or deck is empty' };
      }

      deductResources(player.resources, BUILD_COSTS.devCard);
      addResources(nextState.bank, BUILD_COSTS.devCard);

      const cardType = nextState.devDeck.pop()!;
      const card: DevCardInstance = {
        id: nextId('dev'),
        type: cardType,
        boughtOnTurn: nextState.turnNumber,
      };
      player.devCards.push(card);
      nextState.stats.devCardsBoughtByPlayer[player.id] =
        (nextState.stats.devCardsBoughtByPlayer[player.id] ?? 0) + 1;

      if (cardType === 'victoryPoint') {
        player.hiddenVP += 1;
      }

      addLog(nextState, 'devCard', `${player.name} bought a Development Card.`, player.id);
      checkWin(nextState);
      return { state: nextState };
    }

    case 'PLAY_DEV_CARD': {
      if (nextState.phase !== 'PRE_ROLL' && nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot play development card in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (nextState.playedDevCardThisTurn) {
        return { state, error: 'Already played a development card this turn' };
      }

      const cardIdx = player.devCards.findIndex((c) => c.id === action.cardId);
      if (cardIdx === -1) {
        return { state, error: 'Development card not found' };
      }
      const card = player.devCards[cardIdx];
      if (card.type === 'victoryPoint') {
        return { state, error: 'Victory Point cards cannot be played' };
      }
      if (card.boughtOnTurn >= nextState.turnNumber) {
        return { state, error: 'Cannot play a development card bought this turn' };
      }

      player.devCards.splice(cardIdx, 1);
      nextState.playedDevCardThisTurn = true;
      const returnPhase = nextState.phase;

      switch (card.type) {
        case 'knight': {
          player.playedKnights += 1;
          addLog(nextState, 'devCard', `${player.name} played a Knight!`, player.id);
          updateLargestArmy(nextState);
          if (checkWin(nextState)) {
            return { state: nextState };
          }
          nextState.returnPhaseAfterRobber = returnPhase;
          nextState.phase = 'MOVE_ROBBER';
          return { state: nextState };
        }
        case 'roadBuilding': {
          addLog(nextState, 'devCard', `${player.name} played Road Building!`, player.id);
          const remaining = Math.min(2, player.piecesRemaining.roads);
          if (remaining > 0) {
            nextState.roadBuildingRemaining = remaining;
            nextState.returnPhaseAfterDev = returnPhase;
            nextState.phase = 'ROAD_BUILDING';
            if (getLegalActions(nextState, player.id).legalRoadEdgeIds.length === 0) {
              nextState.roadBuildingRemaining = 0;
              nextState.phase = returnPhase;
            }
          }
          return { state: nextState };
        }
        case 'yearOfPlenty': {
          addLog(nextState, 'devCard', `${player.name} played Year of Plenty!`, player.id);
          nextState.returnPhaseAfterDev = returnPhase;
          nextState.phase = 'YEAR_OF_PLENTY';
          return { state: nextState };
        }
        case 'monopoly': {
          addLog(nextState, 'devCard', `${player.name} played Monopoly!`, player.id);
          nextState.returnPhaseAfterDev = returnPhase;
          nextState.phase = 'MONOPOLY';
          return { state: nextState };
        }
      }
      return { state: nextState };
    }

    case 'SELECT_YEAR_OF_PLENTY': {
      if (nextState.phase !== 'YEAR_OF_PLENTY') {
        return { state, error: 'Not in Year of Plenty phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }

      const [r1, r2] = action.resources;
      if (r1 === r2) {
        if (nextState.bank[r1] < 2) {
          return { state, error: `Bank does not have 2 ${r1}` };
        }
        nextState.bank[r1] -= 2;
        player.resources[r1] += 2;
        nextState.stats.resourcesGainedByPlayer[player.id][r1] += 2;
      } else {
        if (nextState.bank[r1] < 1 || nextState.bank[r2] < 1) {
          return { state, error: 'Bank does not have requested resources' };
        }
        nextState.bank[r1] -= 1;
        nextState.bank[r2] -= 1;
        player.resources[r1] += 1;
        player.resources[r2] += 1;
        nextState.stats.resourcesGainedByPlayer[player.id][r1] += 1;
        nextState.stats.resourcesGainedByPlayer[player.id][r2] += 1;
      }

      addLog(
        nextState,
        'devCard',
        `${player.name} took ${r1} and ${r2} from the bank.`,
        player.id
      );
      nextState.phase = nextState.returnPhaseAfterDev;
      return { state: nextState };
    }

    case 'SELECT_MONOPOLY': {
      if (nextState.phase !== 'MONOPOLY') {
        return { state, error: 'Not in Monopoly phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }

      let stolenTotal = 0;
      for (const other of nextState.players) {
        if (other.id === player.id) continue;
        const amt = other.resources[action.resource];
        if (amt > 0) {
          other.resources[action.resource] = 0;
          player.resources[action.resource] += amt;
          stolenTotal += amt;
        }
      }

      addLog(
        nextState,
        'devCard',
        `${player.name} monopolized ${action.resource} (gained ${stolenTotal}).`,
        player.id
      );
      nextState.phase = nextState.returnPhaseAfterDev;
      return { state: nextState };
    }

    case 'BANK_TRADE': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot trade in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }
      if (!RESOURCES.includes(action.give) || !RESOURCES.includes(action.receive) ||
          action.give === action.receive || !Number.isSafeInteger(action.giveAmount) || action.giveAmount <= 0) {
        return { state, error: 'Invalid bank trade' };
      }

      const ratio = getBestTradeRatio(nextState, player.id, action.give);
      if (action.giveAmount % ratio !== 0) {
        return { state, error: `Must trade in multiples of ${ratio}` };
      }
      const receiveAmount = action.giveAmount / ratio;

      if (player.resources[action.give] < action.giveAmount) {
        return { state, error: 'Insufficient resources' };
      }
      if (nextState.bank[action.receive] < receiveAmount) {
        return { state, error: 'Bank lacks requested resource' };
      }

      player.resources[action.give] -= action.giveAmount;
      nextState.bank[action.give] += action.giveAmount;
      nextState.bank[action.receive] -= receiveAmount;
      player.resources[action.receive] += receiveAmount;

      nextState.stats.tradesCompletedByPlayer[player.id] =
        (nextState.stats.tradesCompletedByPlayer[player.id] ?? 0) + 1;

      addLog(
        nextState,
        'trade',
        `${player.name} traded ${action.giveAmount} ${action.give} for ${receiveAmount} ${action.receive} with the bank.`,
        player.id,
        { exchange: { give: { [action.give]: action.giveAmount }, receive: { [action.receive]: receiveAmount } } }
      );
      return { state: nextState };
    }

    case 'CREATE_TRADE_OFFER': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot create trade offer in current phase' };
      }
      const original = action.counterOfId
        ? nextState.activeTrades.find((trade) => trade.id === action.counterOfId)
        : undefined;
      const isCounter = original && canCounterTrade(nextState, original, player.id);
      if (action.counterOfId && !isCounter) {
        return { state, error: 'This offer can no longer be countered.' };
      }
      if (!isCounter && action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Only the active player can propose trades' };
      }
      if (!action.give || !action.want ||
          !RESOURCES.every((resource) =>
            Number.isSafeInteger(action.give[resource]) && action.give[resource] >= 0 &&
            Number.isSafeInteger(action.want[resource]) && action.want[resource] >= 0
          ) ||
          totalResources(action.give) <= 0 || totalResources(action.want) <= 0) {
        return { state, error: 'Trade must offer and request at least 1 resource' };
      }
      if (RESOURCES.some((resource) => action.give[resource] > 0 && action.want[resource] > 0)) {
        return { state, error: 'Choose different resources to give and receive.' };
      }
      if (!canAfford(player.resources, action.give)) {
        return { state, error: 'Insufficient resources for trade offer' };
      }

      const available = availableTradeResources(nextState, player.id);
      if (RESOURCES.some((resource) => action.want[resource] > 0 && !available.includes(resource))) {
        return { state, error: 'No other available player holds one of the requested resources.' };
      }

      const targetIds = original ? [original.fromPlayerId] : action.targetPlayerIds;
      if (targetIds !== null && !Array.isArray(targetIds)) {
        return { state, error: 'Choose at least one available player.' };
      }
      const targets = tradeRecipients(nextState, player.id)
        .filter((target) => targetIds === null || targetIds.includes(target.id))
        .map((target) => target.id);
      if (!targets.length) return { state, error: 'Choose at least one available player.' };

      const responses: TradeOffer['responses'] = Object.fromEntries(targets.map((id) => [id, 'pending']));

      const offer: TradeOffer = {
        id: nextId('trade'),
        fromPlayerId: player.id,
        targetPlayerIds: targetIds === null ? null : targets,
        give: { ...action.give },
        want: { ...action.want },
        responses,
        status: 'open',
        createdAt: Date.now(),
        counterOfId: action.counterOfId,
      };

      if (original?.responses[player.id] === 'pending') {
        original.responses[player.id] = 'declined';
        if (Object.values(original.responses).every((response) => response === 'declined')) {
          original.status = 'cancelled';
          if (original.autoDeclinedPlayerIds?.length) original.declinedOnTurn = nextState.turnNumber;
        }
      }
      nextState.activeTrades.push(offer);
      addLog(nextState, 'trade', `${player.name} ${original ? 'made a counteroffer' : 'proposed a trade'}.`, player.id);
      return { state: nextState };
    }

    case 'RESPOND_TRADE': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot respond to trade in current phase' };
      }
      const trade = nextState.activeTrades.find((t) => t.id === action.tradeId);
      if (!trade || trade.status !== 'open') {
        return { state, error: 'Trade offer is not open' };
      }
      if (action.playerId === trade.fromPlayerId) {
        return { state, error: 'Cannot respond to your own trade offer' };
      }
      if (!(action.playerId in trade.responses)) {
        return { state, error: 'You are not a target of this trade' };
      }
      if (trade.responses[action.playerId] !== 'pending') {
        return { state, error: 'This player has already responded to the offer.' };
      }
      if (action.response === 'accepted' && !canAfford(player.resources, trade.want)) {
        return { state, error: 'Insufficient resources to accept trade' };
      }

      trade.responses[action.playerId] = action.response;
      if (Object.values(trade.responses).every((r) => r === 'declined')) {
        trade.status = 'cancelled';
        trade.declinedOnTurn = nextState.turnNumber;
      }
      return { state: nextState };
    }

    case 'CONFIRM_TRADE': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot confirm trade in current phase' };
      }
      const trade = nextState.activeTrades.find((t) => t.id === action.tradeId);
      if (!trade || trade.status !== 'open') {
        return { state, error: 'Trade offer is not open' };
      }
      if (action.playerId !== trade.fromPlayerId) {
        return { state, error: 'Only the offer creator can confirm the trade' };
      }
      if (trade.responses[action.acceptedByPlayerId] !== 'accepted') {
        return { state, error: 'Target player has not accepted the trade' };
      }

      const partner = nextState.players.find((p) => p.id === action.acceptedByPlayerId);
      if (!partner) {
        return { state, error: 'Partner player not found' };
      }
      if (!canAfford(player.resources, trade.give) || !canAfford(partner.resources, trade.want)) {
        return { state, error: 'One or both players can no longer afford this trade' };
      }

      deductResources(player.resources, trade.give);
      addResources(partner.resources, trade.give);
      deductResources(partner.resources, trade.want);
      addResources(player.resources, trade.want);

      trade.status = 'completed';
      nextState.stats.tradesCompletedByPlayer[player.id] =
        (nextState.stats.tradesCompletedByPlayer[player.id] ?? 0) + 1;
      nextState.stats.tradesCompletedByPlayer[partner.id] =
        (nextState.stats.tradesCompletedByPlayer[partner.id] ?? 0) + 1;

      addLog(
        nextState,
        'trade',
        `${player.name} completed a trade with ${partner.name}.`,
        player.id,
        { exchange: { give: trade.give, receive: trade.want, partnerId: partner.id } }
      );
      return { state: nextState };
    }

    case 'CANCEL_TRADE': {
      const trade = nextState.activeTrades.find((t) => t.id === action.tradeId);
      if (!trade || trade.status !== 'open') {
        return { state, error: 'Trade offer is not open' };
      }
      if (action.playerId !== trade.fromPlayerId) {
        return { state, error: 'Only the offer creator can cancel the trade' };
      }
      trade.status = 'cancelled';
      return { state: nextState };
    }

    case 'END_TURN': {
      if (nextState.phase !== 'MAIN') {
        return { state, error: 'Cannot end turn in current phase' };
      }
      if (action.playerId !== nextState.activePlayerId) {
        return { state, error: 'Not your turn' };
      }

      for (const trade of nextState.activeTrades) {
        if (trade.status === 'open') {
          trade.status = 'cancelled';
        }
      }

      const currIdx = nextState.playerOrder.indexOf(nextState.activePlayerId);
      const nextIdx = (currIdx + 1) % nextState.playerOrder.length;
      nextState.activePlayerId = nextState.playerOrder[nextIdx];
      nextState.turnNumber += 1;
      nextState.stats.turnsElapsed += 1;
      nextState.playedDevCardThisTurn = false;
      nextState.lastRollEvents = [];
      nextState.phase = 'PRE_ROLL';
      nextState.turnDeadline = computeDeadline(nextState.settings);

      return { state: nextState };
    }
  }
}

export function toClientGameState(
  state: GameState,
  viewerPlayerId: string | null
): ClientGameState {
  const publicPlayers: PublicPlayerState[] = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    color: p.color,
    isBot: p.isBot,
    botDifficulty: p.botDifficulty,
    connected: p.connected,
    resourceCount: totalResources(p.resources),
    devCardCount: p.devCards.length,
    playedKnights: p.playedKnights,
    longestRoadLength: p.longestRoadLength,
    visibleVP: p.visibleVP,
    hasLongestRoad: p.hasLongestRoad,
    hasLargestArmy: p.hasLargestArmy,
    piecesRemaining: { ...p.piecesRemaining },
    mustDiscardCount: p.mustDiscardCount,
    hasDiscarded: p.hasDiscarded,
  }));

  const viewer = viewerPlayerId
    ? state.players.find((p) => p.id === viewerPlayerId) ?? null
    : null;

  const legalActions: LegalActions = viewerPlayerId
    ? getLegalActions(state, viewerPlayerId)
    : {
        canRoll: false,
        canEndTurn: false,
        canBuyDevCard: false,
        canTrade: false,
        legalSettlementVertexIds: [],
        legalRoadEdgeIds: [],
        legalCityVertexIds: [],
        legalRobberHexIds: [],
        playableDevCardIds: [],
        tradeRatios: { lumber: 4, brick: 4, wool: 4, grain: 4, ore: 4 },
      };

  return {
    gameId: state.gameId,
    roomCode: state.roomCode,
    settings: { ...state.settings },
    board: state.board,
    players: publicPlayers,
    myPlayerId: viewerPlayerId,
    myResources: viewer ? { ...viewer.resources } : EMPTY_RESOURCES(),
    availableTradeResources: viewer && state.phase === 'MAIN' ? availableTradeResources(state, viewer.id) : [],
    myDevCards: viewer ? viewer.devCards.map((c) => ({ ...c })) : [],
    myHiddenVP: viewer ? viewer.hiddenVP : 0,
    phase: state.phase,
    activePlayerId: state.activePlayerId,
    turnNumber: state.turnNumber,
    turnDeadline: state.turnDeadline,
    lastDice: state.lastDice,
    lastRollEvents: state.lastRollEvents,
    bank: { ...state.bank },
    devDeckCount: state.devDeck.length,
    activeTrades: state.activeTrades.map(({ autoDeclinedPlayerIds, ...offer }) => ({
      ...offer,
      ...(viewerPlayerId && autoDeclinedPlayerIds?.includes(viewerPlayerId)
        ? { autoDeclinedPlayerIds: [viewerPlayerId] }
        : {}),
    })),
    stealCandidates: state.stealCandidates,
    roadBuildingRemaining: state.roadBuildingRemaining,
    playedDevCardThisTurn: state.playedDevCardThisTurn,
    longestRoadHolder: state.longestRoadHolder,
    largestArmyHolder: state.largestArmyHolder,
    winnerId: state.winnerId,
    logs: state.logs,
    stats: state.stats,
    legalActions,
  };
}

export { EMPTY_RESOURCES };
