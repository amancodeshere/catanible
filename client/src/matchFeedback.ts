import type { ClientGameState, TradeOffer } from '@catanible/shared';

export function localTurnKey(state: ClientGameState): string | null {
  if (!state.myPlayerId || state.activePlayerId !== state.myPlayerId || state.phase === 'GAME_OVER') return null;
  const step = state.phase.startsWith('SETUP_') ? state.phase.slice(-1) : state.turnNumber;
  const stage = state.phase.startsWith('SETUP_') ? 'setup' : 'turn';
  return `${state.gameId}:${stage}:${step}`;
}

export function tradePriority(offer: TradeOffer, playerId: string): number {
  if (offer.status !== 'open') return 0;
  if (offer.fromPlayerId === playerId) {
    return Object.values(offer.responses).includes('accepted') ? 3 : 1;
  }
  if (offer.responses[playerId] === 'pending') return 2;
  return offer.responses[playerId] === 'accepted' ? 1 : 0;
}
