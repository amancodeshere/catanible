import type { BoardState, GameState } from './types.js';

export function computeLongestRoadForPlayer(board: BoardState, playerId: string): number {
  const playerEdges = Object.values(board.edges).filter(
    (e) => e.road?.playerId === playerId
  );

  if (playerEdges.length === 0) {
    return 0;
  }

  const visitedEdges = new Set<string>();

  const dfs = (vertexId: string): number => {
    const vertex = board.vertices[vertexId];
    if (!vertex) return 0;

    // Cannot pass through a vertex occupied by an opponent's settlement or city
    if (vertex.building && vertex.building.playerId !== playerId) {
      return 0;
    }

    let best = 0;
    for (const edgeId of vertex.edgeIds) {
      if (visitedEdges.has(edgeId)) continue;
      const edge = board.edges[edgeId];
      if (!edge || edge.road?.playerId !== playerId) continue;

      visitedEdges.add(edgeId);
      const nextVertexId =
        edge.vertexIds[0] === vertexId ? edge.vertexIds[1] : edge.vertexIds[0];
      const len = 1 + dfs(nextVertexId);
      if (len > best) best = len;
      visitedEdges.delete(edgeId);
    }

    return best;
  };

  let maxLength = 0;
  for (const edge of playerEdges) {
    visitedEdges.add(edge.id);
    // Explore starting from vertexIds[0] -> vertexIds[1]
    const lenA = 1 + dfs(edge.vertexIds[1]);
    // Explore starting from vertexIds[1] -> vertexIds[0]
    const lenB = 1 + dfs(edge.vertexIds[0]);
    visitedEdges.delete(edge.id);

    if (lenA > maxLength) maxLength = lenA;
    if (lenB > maxLength) maxLength = lenB;
  }

  return maxLength;
}

export interface LongestRoadChange {
  previousHolderId: string | null;
  newHolderId: string | null;
}

export function recalculateLongestRoad(state: GameState): LongestRoadChange {
  const previousHolderId = state.longestRoadHolder;

  for (const player of state.players) {
    player.longestRoadLength = computeLongestRoadForPlayer(state.board, player.id);
  }

  const maxLen = Math.max(0, ...state.players.map((p) => p.longestRoadLength));
  const topPlayers =
    maxLen >= 5
      ? state.players.filter((p) => p.longestRoadLength === maxLen)
      : [];

  let newHolderId: string | null = previousHolderId;

  if (previousHolderId) {
    const holder = state.players.find((p) => p.id === previousHolderId);
    if (!holder || holder.longestRoadLength < 5) {
      // Holder dropped below 5: remove award, grant to unique max >= 5 if one exists
      if (holder && holder.hasLongestRoad) {
        holder.hasLongestRoad = false;
        holder.visibleVP = Math.max(0, holder.visibleVP - 2);
      }
      newHolderId = topPlayers.length === 1 ? topPlayers[0].id : null;
    } else if (maxLen > holder.longestRoadLength) {
      // Someone strictly beat the current holder
      holder.hasLongestRoad = false;
      holder.visibleVP = Math.max(0, holder.visibleVP - 2);
      newHolderId = topPlayers.length === 1 ? topPlayers[0].id : null;
    } else {
      // Holder still has >= 5 and nobody strictly beat them (ties keep holder)
      newHolderId = previousHolderId;
    }
  } else {
    // No current holder: unique player with >= 5 claims it
    newHolderId = topPlayers.length === 1 ? topPlayers[0].id : null;
  }

  if (newHolderId && newHolderId !== previousHolderId) {
    const newHolder = state.players.find((p) => p.id === newHolderId);
    if (newHolder && !newHolder.hasLongestRoad) {
      newHolder.hasLongestRoad = true;
      newHolder.visibleVP += 2;
    }
  }

  state.longestRoadHolder = newHolderId;
  return { previousHolderId, newHolderId };
}
