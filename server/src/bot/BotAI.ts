import {
  BUILD_COSTS,
  EMPTY_RESOURCES,
  PIP_COUNT,
  RESOURCES,
  TERRAIN_TO_RESOURCE,
  canAfford,
  getLegalActions,
  totalResources,
  type BotDifficulty,
  type GameAction,
  type GameState,
  type PlayerState,
  type ResourceMap,
  type ResourceType,
  type TradeOffer,
} from '@catanible/shared';

function getPips(numberToken: number | null): number {
  if (numberToken === null) return 0;
  return PIP_COUNT[numberToken] ?? 0;
}

function scoreVertex(
  state: GameState,
  vertexId: string,
  difficulty: BotDifficulty,
  existingResources?: Set<ResourceType>
): number {
  const vertex = state.board.vertices[vertexId];
  if (!vertex) return -1;

  let score = 0;
  const localResources = new Set<ResourceType>();

  for (const hexId of vertex.hexIds) {
    const hex = state.board.hexes[hexId];
    if (!hex) continue;
    const res = TERRAIN_TO_RESOURCE[hex.terrain];
    const pips = getPips(hex.numberToken);
    score += pips;
    if (res) {
      localResources.add(res);
      if (existingResources && !existingResources.has(res)) {
        score += difficulty === 'hard' ? 2.5 : difficulty === 'medium' ? 1.5 : 0.5;
      }
      // Slight preference for ore & grain on higher difficulties (city/dev power)
      if (difficulty === 'hard' && (res === 'ore' || res === 'grain')) {
        score += 0.6;
      }
    }
  }

  // Resource diversity bonus
  const diversityWeight = difficulty === 'hard' ? 3.5 : difficulty === 'medium' ? 2.5 : 1;
  score += localResources.size * diversityWeight;

  // Port value
  if (vertex.port) {
    if (vertex.port === '3:1') {
      score += 2.2;
    } else if (localResources.has(vertex.port)) {
      score += 4.0;
    } else {
      score += 1.5;
    }
  }

  if (difficulty === 'easy') {
    score += Math.random() * 4;
  }

  return score;
}

function getBotOwnedResources(state: GameState, botId: string): Set<ResourceType> {
  const owned = new Set<ResourceType>();
  for (const vertex of Object.values(state.board.vertices)) {
    if (vertex.building?.playerId === botId) {
      for (const hexId of vertex.hexIds) {
        const hex = state.board.hexes[hexId];
        if (!hex) continue;
        const res = TERRAIN_TO_RESOURCE[hex.terrain];
        if (res) owned.add(res);
      }
    }
  }
  return owned;
}

function isVertexOpenForSettlement(state: GameState, vertexId: string): boolean {
  const v = state.board.vertices[vertexId];
  if (!v || v.building !== null) return false;
  for (const adjId of v.adjacentVertexIds) {
    if (state.board.vertices[adjId]?.building !== null) return false;
  }
  return true;
}

function scoreRoadEdge(
  state: GameState,
  botId: string,
  edgeId: string,
  difficulty: BotDifficulty
): number {
  const edge = state.board.edges[edgeId];
  if (!edge) return -1;

  let bestScore = 0;
  for (const vId of edge.vertexIds) {
    const v = state.board.vertices[vId];
    if (!v) continue;

    // Skip the vertex where we already have a building
    if (v.building?.playerId === botId) continue;

    // If this vertex itself is open, score it directly
    if (isVertexOpenForSettlement(state, vId)) {
      bestScore = Math.max(bestScore, scoreVertex(state, vId, difficulty) + 4);
    }

    // Look 1 step further (2-away vertex from our settlement)
    for (const nextVId of v.adjacentVertexIds) {
      if (isVertexOpenForSettlement(state, nextVId)) {
        bestScore = Math.max(bestScore, scoreVertex(state, nextVId, difficulty));
      }
    }
  }

  if (difficulty === 'easy') {
    bestScore += Math.random() * 3;
  }

  return bestScore;
}

function pickBestId(
  ids: string[],
  scorer: (id: string) => number
): string {
  let bestId = ids[0];
  let bestScore = -Infinity;
  for (const id of ids) {
    const s = scorer(id);
    if (s > bestScore) {
      bestScore = s;
      bestId = id;
    }
  }
  return bestId;
}

function chooseDiscard(bot: PlayerState): ResourceMap {
  const toDiscard = bot.mustDiscardCount;
  const discard = EMPTY_RESOURCES();
  const remaining: ResourceMap = { ...bot.resources };

  // Target keeping resources toward best buildable goal
  const keepTarget: ResourceMap = EMPTY_RESOURCES();
  if (remaining.grain >= 1 && remaining.ore >= 2) {
    // Aim for city
    keepTarget.grain = 2;
    keepTarget.ore = 3;
  } else {
    // Aim for settlement
    keepTarget.lumber = 1;
    keepTarget.brick = 1;
    keepTarget.wool = 1;
    keepTarget.grain = 1;
  }

  let discarded = 0;
  while (discarded < toDiscard) {
    let bestRes: ResourceType | null = null;
    let bestSurplus = -Infinity;

    for (const r of RESOURCES) {
      if (remaining[r] <= 0) continue;
      const surplus = remaining[r] - keepTarget[r];
      if (surplus > bestSurplus) {
        bestSurplus = surplus;
        bestRes = r;
      }
    }

    if (!bestRes) break;
    remaining[bestRes] -= 1;
    discard[bestRes] += 1;
    discarded += 1;
  }

  return discard;
}

function scoreRobberHex(
  state: GameState,
  botId: string,
  hexId: string,
  difficulty: BotDifficulty
): number {
  const hex = state.board.hexes[hexId];
  if (!hex) return -1000;

  const pips = getPips(hex.numberToken);
  let score = 0;

  const seenPlayers = new Set<string>();
  for (const vId of hex.vertexIds) {
    const v = state.board.vertices[vId];
    if (!v?.building) continue;

    if (v.building.playerId === botId) {
      return -1000;
    }

    const opp = state.players.find((p) => p.id === v.building!.playerId);
    if (!opp) continue;

    const multiplier = v.building.type === 'city' ? 2 : 1;
    const vpWeight = 1 + opp.visibleVP * 0.25;
    score += pips * multiplier * vpWeight;

    if (!seenPlayers.has(opp.id) && totalResources(opp.resources) >= 1) {
      score += 3;
      seenPlayers.add(opp.id);
    }
  }

  if (difficulty === 'easy') {
    score += Math.random() * 5;
  }

  return score;
}

function isRobberHurtingBot(state: GameState, botId: string): boolean {
  for (const hex of Object.values(state.board.hexes)) {
    if (!hex.hasRobber) continue;
    for (const vId of hex.vertexIds) {
      if (state.board.vertices[vId]?.building?.playerId === botId) {
        return true;
      }
    }
  }
  return false;
}

function chooseNeededResources(
  state: GameState,
  bot: PlayerState
): [ResourceType, ResourceType] {
  const available = RESOURCES.filter((r) => state.bank[r] > 0);
  if (available.length === 0) return ['lumber', 'brick'];

  const goals: ResourceMap[] = [
    BUILD_COSTS.city,
    BUILD_COSTS.settlement,
    BUILD_COSTS.devCard,
    BUILD_COSTS.road,
  ];

  const picked: ResourceType[] = [];
  const simulated: ResourceMap = { ...bot.resources };

  for (let i = 0; i < 2; i++) {
    let chosen: ResourceType | null = null;
    for (const goal of goals) {
      for (const r of RESOURCES) {
        if (simulated[r] < goal[r] && state.bank[r] - (picked[0] === r ? 1 : 0) > 0) {
          chosen = r;
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) {
      chosen =
        available.find((r) => state.bank[r] - (picked[0] === r ? 1 : 0) > 0) ?? available[0];
    }
    picked.push(chosen);
    simulated[chosen] += 1;
  }

  return [picked[0], picked[1]];
}

function findUnlockingBankTrade(
  state: GameState,
  bot: PlayerState,
  tradeRatios: Record<ResourceType, number>
): { give: ResourceType; giveAmount: number; receive: ResourceType } | null {
  const goals: ResourceMap[] = [
    BUILD_COSTS.city,
    BUILD_COSTS.settlement,
    BUILD_COSTS.devCard,
    BUILD_COSTS.road,
  ];

  for (const goal of goals) {
    // Check if we are exactly 1 resource short of this goal
    const missing: ResourceType[] = [];
    for (const r of RESOURCES) {
      const diff = goal[r] - bot.resources[r];
      if (diff > 0) {
        for (let k = 0; k < diff; k++) missing.push(r);
      }
    }
    if (missing.length === 1) {
      const receive = missing[0];
      if (state.bank[receive] <= 0) continue;

      for (const give of RESOURCES) {
        if (give === receive) continue;
        const ratio = tradeRatios[give];
        if (bot.resources[give] - goal[give] >= ratio) {
          return { give, giveAmount: ratio, receive };
        }
      }
    }
  }

  // Fallback: if bot has >= 6 of any single resource (risk of 7), trade down
  for (const give of RESOURCES) {
    const ratio = tradeRatios[give];
    if (bot.resources[give] >= Math.max(6, ratio)) {
      const receive = RESOURCES.find((r) => r !== give && state.bank[r] > 0 && bot.resources[r] === 0)
        ?? RESOURCES.find((r) => r !== give && state.bank[r] > 0);
      if (receive) {
        return { give, giveAmount: ratio, receive };
      }
    }
  }

  return null;
}

export class BotAI {
  private timers: Map<string, Set<ReturnType<typeof setTimeout>>> = new Map();
  private scheduledKeys: Set<string> = new Set();

  public cancelRoom(roomCode: string): void {
    const set = this.timers.get(roomCode);
    if (set) {
      for (const t of set) {
        clearTimeout(t);
      }
      set.clear();
      this.timers.delete(roomCode);
    }
    for (const key of Array.from(this.scheduledKeys)) {
      if (key.startsWith(`${roomCode}:`)) {
        this.scheduledKeys.delete(key);
      }
    }
  }

  public scheduleStep(
    roomCode: string,
    getState: () => GameState | null,
    dispatchAction: (action: GameAction) => void
  ): void {
    const state = getState();
    if (!state || state.phase === 'GAME_OVER') return;

    // 1. Check pending trade offers targeting any bot
    for (const offer of state.activeTrades) {
      if (offer.status !== 'open') continue;
      for (const player of state.players) {
        if (!player.isBot || player.id === offer.fromPlayerId) continue;
        const isTargeted =
          offer.targetPlayerIds === null || offer.targetPlayerIds.includes(player.id);
        if (!isTargeted) continue;
        if (offer.responses[player.id] !== 'pending') continue;

        const tradeKey = `${roomCode}:trade:${offer.id}:${player.id}`;
        if (this.scheduledKeys.has(tradeKey)) continue;

        const delay = 600 + Math.floor(Math.random() * 300);
        this.addTimer(roomCode, tradeKey, delay, () => {
          const latest = getState();
          if (!latest || latest.phase === 'GAME_OVER') return;
          const currentOffer = latest.activeTrades.find((t) => t.id === offer.id);
          if (!currentOffer || currentOffer.status !== 'open') return;
          if (currentOffer.responses[player.id] !== 'pending') return;

          const response = this.evaluateTradeOffer(latest, player.id, currentOffer);
          dispatchAction({
            type: 'RESPOND_TRADE',
            playerId: player.id,
            tradeId: currentOffer.id,
            response,
          });
        });
      }
    }

    // 2. In DISCARD phase, schedule each bot that still needs to discard
    if (state.phase === 'DISCARD') {
      for (const player of state.players) {
        if (!player.isBot || player.mustDiscardCount <= 0 || player.hasDiscarded) continue;
        const discardKey = `${roomCode}:discard:${state.turnNumber}:${player.id}`;
        if (this.scheduledKeys.has(discardKey)) continue;

        const delay = 500 + Math.floor(Math.random() * 350);
        this.addTimer(roomCode, discardKey, delay, () => {
          const latest = getState();
          if (!latest || latest.phase !== 'DISCARD') return;
          const bot = latest.players.find((p) => p.id === player.id);
          if (!bot || bot.mustDiscardCount <= 0 || bot.hasDiscarded) return;
          const action = this.chooseAction(latest, bot.id);
          if (action) dispatchAction(action);
        });
      }
      return;
    }

    // 3. Otherwise schedule active bot
    const active = state.players.find((p) => p.id === state.activePlayerId);
    if (!active || !active.isBot) return;

    const actionKey = `${roomCode}:turn:${state.turnNumber}:${state.phase}:${active.id}:${state.logs.length}`;
    if (this.scheduledKeys.has(actionKey)) return;

    const delay = 500 + Math.floor(Math.random() * 350);
    this.addTimer(roomCode, actionKey, delay, () => {
      const latest = getState();
      if (!latest || latest.phase === 'GAME_OVER') return;
      if (latest.activePlayerId !== active.id) return;
      const action = this.chooseAction(latest, active.id);
      if (action) {
        dispatchAction(action);
      }
    });
  }

  private addTimer(
    roomCode: string,
    key: string,
    delayMs: number,
    fn: () => void
  ): void {
    this.scheduledKeys.add(key);
    let set = this.timers.get(roomCode);
    if (!set) {
      set = new Set();
      this.timers.set(roomCode, set);
    }
    const timer = setTimeout(() => {
      this.scheduledKeys.delete(key);
      set?.delete(timer);
      fn();
    }, delayMs);
    set.add(timer);
  }

  public evaluateTradeOffer(
    state: GameState,
    botId: string,
    offer: TradeOffer
  ): 'accepted' | 'declined' {
    const bot = state.players.find((p) => p.id === botId);
    if (!bot) return 'declined';

    if (!canAfford(bot.resources, offer.want)) {
      return 'declined';
    }

    const difficulty: BotDifficulty = bot.botDifficulty ?? 'medium';
    const giveTotal = totalResources(offer.give);
    const wantTotal = totalResources(offer.want);

    if (giveTotal === 0 || wantTotal === 0) return 'declined';

    // Check if bot has surplus of requested resources
    let hasSurplus = true;
    for (const r of RESOURCES) {
      if (offer.want[r] > 0) {
        const minRemain = difficulty === 'hard' ? 1 : 0;
        if (bot.resources[r] - offer.want[r] < minRemain || bot.resources[r] < 2) {
          hasSurplus = false;
          break;
        }
      }
    }

    // Check if offered resources are actually needed
    let givesNeeded = false;
    for (const r of RESOURCES) {
      if (offer.give[r] > 0 && bot.resources[r] <= 1) {
        givesNeeded = true;
        break;
      }
    }

    if (difficulty === 'easy') {
      return giveTotal >= wantTotal && hasSurplus ? 'accepted' : 'declined';
    }

    if (difficulty === 'medium') {
      return giveTotal >= wantTotal && hasSurplus && givesNeeded ? 'accepted' : 'declined';
    }

    // Hard: don't help a player who is about to win unless we get strictly more cards
    const proposer = state.players.find((p) => p.id === offer.fromPlayerId);
    if (proposer && proposer.visibleVP >= state.settings.vpToWin - 2 && giveTotal <= wantTotal) {
      return 'declined';
    }

    return giveTotal >= wantTotal && hasSurplus && givesNeeded ? 'accepted' : 'declined';
  }

  public chooseAction(state: GameState, botId: string): GameAction | null {
    const bot = state.players.find((p) => p.id === botId);
    if (!bot) return null;

    const difficulty: BotDifficulty = bot.botDifficulty ?? 'medium';
    const legal = getLegalActions(state, botId);

    switch (state.phase) {
      case 'SETUP_SETTLEMENT_1':
      case 'SETUP_SETTLEMENT_2': {
        if (legal.legalSettlementVertexIds.length === 0) return null;
        const owned =
          state.phase === 'SETUP_SETTLEMENT_2' ? getBotOwnedResources(state, botId) : undefined;
        const vertexId = pickBestId(legal.legalSettlementVertexIds, (vId) =>
          scoreVertex(state, vId, difficulty, owned)
        );
        return { type: 'PLACE_SETTLEMENT', playerId: botId, vertexId };
      }

      case 'SETUP_ROAD_1':
      case 'SETUP_ROAD_2': {
        if (legal.legalRoadEdgeIds.length === 0) return null;
        const edgeId = pickBestId(legal.legalRoadEdgeIds, (eId) =>
          scoreRoadEdge(state, botId, eId, difficulty)
        );
        return { type: 'PLACE_ROAD', playerId: botId, edgeId };
      }

      case 'PRE_ROLL': {
        if (difficulty !== 'easy' && isRobberHurtingBot(state, botId)) {
          const knightId = legal.playableDevCardIds.find(
            (id) => bot.devCards.find((c) => c.id === id)?.type === 'knight'
          );
          if (knightId) {
            return { type: 'PLAY_DEV_CARD', playerId: botId, cardId: knightId };
          }
        }
        if (legal.canRoll) {
          return { type: 'ROLL_DICE', playerId: botId };
        }
        return null;
      }

      case 'DISCARD': {
        if (bot.mustDiscardCount <= 0 || bot.hasDiscarded) return null;
        return { type: 'DISCARD', playerId: botId, resources: chooseDiscard(bot) };
      }

      case 'MOVE_ROBBER': {
        if (legal.legalRobberHexIds.length === 0) return null;
        const hexId = pickBestId(legal.legalRobberHexIds, (hId) =>
          scoreRobberHex(state, botId, hId, difficulty)
        );
        return { type: 'MOVE_ROBBER', playerId: botId, hexId };
      }

      case 'STEAL': {
        if (state.stealCandidates.length === 0) return null;
        const candidates = state.stealCandidates
          .map((id) => state.players.find((p) => p.id === id))
          .filter((p): p is PlayerState => Boolean(p));

        const withCards = candidates.filter((p) => totalResources(p.resources) >= 1);
        const pool = withCards.length > 0 ? withCards : candidates;
        pool.sort(
          (a, b) =>
            b.visibleVP - a.visibleVP || totalResources(b.resources) - totalResources(a.resources)
        );
        return { type: 'STEAL_FROM', playerId: botId, targetPlayerId: pool[0].id };
      }

      case 'ROAD_BUILDING': {
        if (legal.legalRoadEdgeIds.length === 0) return null;
        const edgeId = pickBestId(legal.legalRoadEdgeIds, (eId) =>
          scoreRoadEdge(state, botId, eId, difficulty)
        );
        return { type: 'BUILD_ROAD', playerId: botId, edgeId };
      }

      case 'YEAR_OF_PLENTY': {
        return {
          type: 'SELECT_YEAR_OF_PLENTY',
          playerId: botId,
          resources: chooseNeededResources(state, bot),
        };
      }

      case 'MONOPOLY': {
        let bestRes: ResourceType = 'ore';
        let bestCount = -1;
        for (const r of RESOURCES) {
          let oppCount = 0;
          for (const p of state.players) {
            if (p.id !== botId) oppCount += p.resources[r];
          }
          if (oppCount > bestCount) {
            bestCount = oppCount;
            bestRes = r;
          }
        }
        return { type: 'SELECT_MONOPOLY', playerId: botId, resource: bestRes };
      }

      case 'MAIN': {
        // 1. City upgrade
        if (legal.legalCityVertexIds.length > 0) {
          const vertexId = pickBestId(legal.legalCityVertexIds, (vId) =>
            scoreVertex(state, vId, difficulty)
          );
          return { type: 'UPGRADE_CITY', playerId: botId, vertexId };
        }

        // 2. Settlement
        if (legal.legalSettlementVertexIds.length > 0) {
          const vertexId = pickBestId(legal.legalSettlementVertexIds, (vId) =>
            scoreVertex(state, vId, difficulty)
          );
          return { type: 'BUILD_SETTLEMENT', playerId: botId, vertexId };
        }

        // 3. Play helpful Dev Card
        if (legal.playableDevCardIds.length > 0 && !state.playedDevCardThisTurn) {
          for (const cardId of legal.playableDevCardIds) {
            const card = bot.devCards.find((c) => c.id === cardId);
            if (!card) continue;
            if (card.type === 'yearOfPlenty' || card.type === 'monopoly') {
              return { type: 'PLAY_DEV_CARD', playerId: botId, cardId };
            }
            if (card.type === 'roadBuilding' && bot.piecesRemaining.roads >= 1) {
              return { type: 'PLAY_DEV_CARD', playerId: botId, cardId };
            }
            if (card.type === 'knight' && isRobberHurtingBot(state, botId)) {
              return { type: 'PLAY_DEV_CARD', playerId: botId, cardId };
            }
          }
        }

        // 4. Road toward open settlement spot
        if (legal.legalRoadEdgeIds.length > 0) {
          const shouldBuildRoad =
            bot.piecesRemaining.settlements > 0 &&
            (totalResources(bot.resources) >= 5 || bot.longestRoadLength >= 3 || difficulty !== 'easy');
          if (shouldBuildRoad) {
            const edgeId = pickBestId(legal.legalRoadEdgeIds, (eId) =>
              scoreRoadEdge(state, botId, eId, difficulty)
            );
            return { type: 'BUILD_ROAD', playerId: botId, edgeId };
          }
        }

        // 5. Buy Dev Card
        if (legal.canBuyDevCard) {
          return { type: 'BUY_DEV_CARD', playerId: botId };
        }

        // 6. Bank / Port trade to unlock a build
        if (legal.canTrade) {
          const trade = findUnlockingBankTrade(state, bot, legal.tradeRatios);
          if (trade) {
            return {
              type: 'BANK_TRADE',
              playerId: botId,
              give: trade.give,
              giveAmount: trade.giveAmount,
              receive: trade.receive,
            };
          }
        }

        // 7. End Turn
        if (legal.canEndTurn) {
          return { type: 'END_TURN', playerId: botId };
        }
        return null;
      }

      case 'GAME_OVER':
      default:
        return null;
    }
  }
}
