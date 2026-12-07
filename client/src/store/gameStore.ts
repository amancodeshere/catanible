import { create } from 'zustand';
import {
  AVATARS,
  type BotDifficulty,
  type ChatMessage,
  type ClientGameState,
  type GameSettings,
  type GameActionResult,
  type MapType,
  type PlayerColor,
  type ResourceMap,
  type ResourceType,
  type RoomState,
  type RoomSummary,
  type TradeOffer,
} from '@catanible/shared';
import { getSocket } from '../socket/socketClient';
import { soundEngine } from '../audio/soundEngine';
import { localTurnKey, tradePriority } from '../matchFeedback';

const STORAGE_NAME_KEY = 'catanible_name';
const STORAGE_AVATAR_KEY = 'catanible_avatar';
const STORAGE_TOKEN_KEY = 'catanible_token';

function readStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors
  }
}

function getOrCreatePlayerName(): string {
  const existing = readStorage(STORAGE_NAME_KEY);
  if (existing && existing.trim()) return existing.trim();
  const generated = `Settler${Math.floor(100 + Math.random() * 900)}`;
  writeStorage(STORAGE_NAME_KEY, generated);
  return generated;
}

function getOrCreateAvatar(): string {
  const existing = readStorage(STORAGE_AVATAR_KEY);
  if (existing && AVATARS.includes(existing)) return existing;
  const generated = AVATARS[Math.floor(Math.random() * AVATARS.length)] ?? '🦊';
  writeStorage(STORAGE_AVATAR_KEY, generated);
  return generated;
}

function getOrCreateToken(): string {
  const existing = readStorage(STORAGE_TOKEN_KEY);
  if (existing && existing.trim()) return existing.trim();
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  writeStorage(STORAGE_TOKEN_KEY, generated);
  return generated;
}

function getInitialScreen(): 'home' | 'room' | 'game' | 'leaderboard' {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.toLowerCase();
  if (path === '/leaderboard') return 'leaderboard';
  return 'home';
}

function getRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/room\/([A-Za-z0-9]{4,10})\/?$/i);
  const code = match?.[1] ?? new URLSearchParams(window.location.search).get('room');
  return code && /^[a-z0-9]{4,10}$/i.test(code) ? code.toUpperCase() : null;
}

function pushPath(path: string): void {
  try {
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  } catch {
    // Ignore history errors
  }
}

export type ScreenType = 'home' | 'room' | 'game' | 'leaderboard';
export type BuildMode = 'none' | 'road' | 'settlement' | 'city';
export type ModalType = 'none' | 'trade' | 'rules' | 'profile';

export interface ToastState {
  message: string;
  type: 'error' | 'info' | 'success';
}

export interface GameStoreState {
  playerName: string;
  playerAvatar: string;
  playerToken: string;
  muted: boolean;
  screen: ScreenType;
  connectionStatus: 'connecting' | 'connected' | 'disconnected';
  publicRooms: RoomSummary[];
  roomState: RoomState | null;
  gameState: ClientGameState | null;
  myPlayerId: string | null;
  chatMessages: ChatMessage[];
  buildMode: BuildMode;
  activeModal: ModalType;
  counterOfferTarget: TradeOffer | null;
  toast: ToastState | null;

  initSocket: () => void;
  setScreen: (screen: ScreenType) => void;
  setProfile: (name: string, avatar: string) => void;
  toggleMute: () => void;
  setBuildMode: (mode: BuildMode) => void;
  setActiveModal: (modal: ModalType) => void;
  openCounterOffer: (offer: TradeOffer) => void;
  showToast: (message: string, type?: 'error' | 'info' | 'success') => void;
  clearToast: () => void;
  refreshRooms: () => void;
  createRoom: (settings?: Partial<GameSettings>) => void;
  joinRoom: (code: string) => void;
  leaveRoom: () => void;
  playVsBots: (difficulty?: BotDifficulty, mapType?: MapType) => void;
  quickMatch: (mapType?: MapType) => void;
  updateSettings: (settings: Partial<GameSettings>) => void;
  pickColor: (color: PlayerColor) => void;
  toggleReady: () => void;
  addBot: (difficulty?: BotDifficulty) => void;
  removeBot: (botId: string) => void;
  kickPlayer: (targetPlayerId: string) => void;
  startGame: () => void;
  sendChat: (text: string) => void;
  placeSettlement: (vertexId: string) => void;
  placeRoad: (edgeId: string) => void;
  rollDice: () => void;
  discardResources: (resources: ResourceMap) => void;
  moveRobber: (hexId: string) => void;
  stealFrom: (targetPlayerId: string) => void;
  buildRoad: (edgeId: string) => void;
  buildSettlement: (vertexId: string) => void;
  upgradeCity: (vertexId: string) => void;
  buyDevCard: () => void;
  playDevCard: (cardId: string) => void;
  selectYearOfPlenty: (resources: [ResourceType, ResourceType]) => void;
  selectMonopoly: (resource: ResourceType) => void;
  bankTrade: (give: ResourceType, giveAmount: number, receive: ResourceType) => Promise<GameActionResult>;
  createTradeOffer: (
    give: ResourceMap,
    want: ResourceMap,
    targetPlayerIds: string[] | null,
    counterOfId?: string
  ) => Promise<GameActionResult>;
  respondTrade: (tradeId: string, response: 'accepted' | 'declined') => void;
  confirmTrade: (tradeId: string, acceptedByPlayerId: string) => void;
  cancelTrade: (tradeId: string) => void;
  endTurn: () => void;
  rematch: () => void;
}

let socketInitialized = false;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useGameStore = create<GameStoreState>()((set, get) => ({
  playerName: getOrCreatePlayerName(),
  playerAvatar: getOrCreateAvatar(),
  playerToken: getOrCreateToken(),
  muted: soundEngine.isMuted(),
  screen: getInitialScreen(),
  connectionStatus: 'connecting',
  publicRooms: [],
  roomState: null,
  gameState: null,
  myPlayerId: null,
  chatMessages: [],
  buildMode: 'none',
  activeModal: 'none',
  counterOfferTarget: null,
  toast: null,

  initSocket: () => {
    if (socketInitialized) return;
    socketInitialized = true;

    const socket = getSocket();
    if (socket.connected) {
      set({ connectionStatus: 'connected' });
    }

    socket.on('connect', () => {
      set({ connectionStatus: 'connected' });
      socket.emit('lobby:list');

      const state = get();
      const currentRoomCode = state.roomState?.code;
      const targetCode = currentRoomCode ?? getRoomCodeFromUrl();
      if (targetCode) {
        socket.emit(currentRoomCode ? 'room:rejoin' : 'room:join', {
          code: targetCode,
          playerToken: state.playerToken,
          playerName: state.playerName,
          avatar: state.playerAvatar,
        });
      }
    });

    socket.on('disconnect', () => {
      set({ connectionStatus: 'disconnected' });
    });

    socket.on('connect_error', () => {
      set({ connectionStatus: 'disconnected' });
    });

    socket.on('lobby:rooms', (rooms) => {
      set({ publicRooms: rooms });
    });

    socket.on('room:joined', ({ code, playerId }) => {
      set({ myPlayerId: playerId });
      pushPath(`/room/${code}`);
    });

    socket.on('room:state', (room) => {
      const prev = get();
      set({
        roomState: room,
        ...(room.started ? {} : { screen: 'room', gameState: null, buildMode: 'none' as const }),
      });
      if (!room.started && prev.screen === 'game') {
        set({ activeModal: 'none', counterOfferTarget: null });
      }
    });

    socket.on('room:kicked', ({ reason }) => {
      set({
        roomState: null,
        gameState: null,
        myPlayerId: null,
        chatMessages: [],
        buildMode: 'none',
        activeModal: 'none',
        counterOfferTarget: null,
        screen: 'home',
      });
      pushPath('/');
      get().showToast(reason || 'You were removed from the room.', 'error');
    });

    socket.on('game:state', (next) => {
      const prev = get().gameState;

      const before = prev?.gameId === next.gameId ? prev : null;
      const turn = localTurnKey(next);
      if (turn && (!before || turn !== localTurnKey(before))) soundEngine.playTurnStart();

      if (before) {
        const diceChanged = next.lastDice !== null && next.stats.totalRolls > before.stats.totalRolls;
        if (diceChanged && next.lastDice) {
          soundEngine.playDiceRoll();
          if (next.lastDice[0] + next.lastDice[1] === 7) {
            soundEngine.playRobber(0.36);
          } else if (next.lastRollEvents.some((event) => event.playerId === next.myPlayerId)) {
            soundEngine.playResourceGain(0.36);
          }
        }

        const lastSeen = before.logs.at(-1)?.id;
        const lastSeenIndex = next.logs.findIndex((entry) => entry.id === lastSeen);
        const newLogs = next.logs.slice(lastSeen && lastSeenIndex === -1 ? -1 : lastSeenIndex + 1);
        const build = newLogs.find((entry) => entry.type === 'build');
        if (build) soundEngine.playBuild(build.piece);
        if (newLogs.some((entry) => entry.exchange &&
          (entry.playerId === next.myPlayerId || entry.exchange.partnerId === next.myPlayerId))) {
          soundEngine.playTradeSuccess();
        }
        if (newLogs.some((entry) => entry.type === 'robber') && !diceChanged) soundEngine.playRobber();

        if (before.phase !== 'GAME_OVER' && next.phase === 'GAME_OVER') soundEngine.playVictory();
      }

      const playerId = next.myPlayerId;
      if (next.phase === 'MAIN' && playerId) {
        const previousOffers = before?.activeTrades ?? [];
        const needsTradeResponse = next.activeTrades.some((offer) => {
          const priority = tradePriority(offer, playerId);
          if (priority < 2) return false;
          const previous = previousOffers.find((trade) => trade.id === offer.id);
          return !previous || tradePriority(previous, playerId) < priority;
        });
        if (needsTradeResponse) soundEngine.playTradeOffer();
      }

      const currentBuildMode = get().buildMode;
      const canStayInBuildMode =
        next.activePlayerId === next.myPlayerId &&
        (next.phase === 'MAIN' || next.phase === 'ROAD_BUILDING');

      set({
        gameState: next,
        myPlayerId: next.myPlayerId,
        screen: 'game',
        buildMode: canStayInBuildMode ? currentBuildMode : 'none',
      });
    });

    socket.on('game:chat', (msg) => {
      set((state) => ({
        chatMessages: [...state.chatMessages.slice(-199), msg],
      }));
    });

    socket.on('game:error', ({ message }) => {
      get().showToast(message, 'error');
    });
  },

  setScreen: (screen) => {
    set({ screen });
    if (screen === 'leaderboard') {
      pushPath('/leaderboard');
    } else if (screen === 'home' && !get().roomState) {
      pushPath('/');
    } else if ((screen === 'room' || screen === 'game') && get().roomState?.code) {
      pushPath(`/room/${get().roomState!.code}`);
    }
  },

  setProfile: (name, avatar) => {
    const cleanName = name.trim().slice(0, 20) || 'Settler';
    const cleanAvatar = AVATARS.includes(avatar) ? avatar : '🦊';
    writeStorage(STORAGE_NAME_KEY, cleanName);
    writeStorage(STORAGE_AVATAR_KEY, cleanAvatar);
    set({ playerName: cleanName, playerAvatar: cleanAvatar });
    soundEngine.playClick();
  },

  toggleMute: () => {
    const next = !get().muted;
    soundEngine.setMuted(next);
    set({ muted: next });
    if (!next) soundEngine.playClick();
  },

  setBuildMode: (mode) => {
    soundEngine.playClick();
    set({ buildMode: mode });
  },

  setActiveModal: (modal) => {
    soundEngine.playClick();
    set({
      activeModal: modal,
      ...(modal !== 'trade' ? { counterOfferTarget: null } : {}),
    });
  },

  openCounterOffer: (offer) => {
    soundEngine.playClick();
    set({
      counterOfferTarget: offer,
      activeModal: 'trade',
    });
  },

  showToast: (message, type = 'info') => {
    if (toastTimer) {
      clearTimeout(toastTimer);
    }
    set({ toast: { message, type } });
    toastTimer = setTimeout(() => {
      set({ toast: null });
      toastTimer = null;
    }, 4000);
  },

  clearToast: () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ toast: null });
  },

  refreshRooms: () => {
    getSocket().emit('lobby:list');
  },

  createRoom: (settings) => {
    const { playerName, playerAvatar, playerToken } = get();
    soundEngine.playClick();
    set({ chatMessages: [] });
    getSocket().emit('room:create', {
      playerName,
      avatar: playerAvatar,
      playerToken,
      settings,
    });
  },

  joinRoom: (code) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      get().showToast('Please enter a room code.', 'error');
      return;
    }
    const { playerName, playerAvatar, playerToken } = get();
    soundEngine.playClick();
    set({ chatMessages: [] });
    getSocket().emit('room:join', {
      code: cleanCode,
      playerName,
      avatar: playerAvatar,
      playerToken,
    });
  },

  leaveRoom: () => {
    soundEngine.playClick();
    getSocket().emit('room:leave');
    set({
      roomState: null,
      gameState: null,
      myPlayerId: null,
      chatMessages: [],
      buildMode: 'none',
      activeModal: 'none',
      counterOfferTarget: null,
      screen: 'home',
    });
    pushPath('/');
    getSocket().emit('lobby:list');
  },

  playVsBots: (difficulty = 'medium', mapType = 'classic4p') => {
    const { playerName, playerAvatar, playerToken } = get();
    soundEngine.playClick();
    set({ chatMessages: [] });
    getSocket().emit('room:playVsBots', {
      playerName,
      avatar: playerAvatar,
      playerToken,
      difficulty,
      mapType,
    });
  },

  quickMatch: (mapType = 'classic4p') => {
    const { playerName, playerAvatar, playerToken } = get();
    soundEngine.playClick();
    set({ chatMessages: [] });
    getSocket().emit('room:quickMatch', {
      playerName,
      avatar: playerAvatar,
      playerToken,
      mapType,
    });
  },

  updateSettings: (settings) => {
    getSocket().emit('room:updateSettings', settings);
  },

  pickColor: (color) => {
    soundEngine.playClick();
    getSocket().emit('room:pickColor', { color });
  },

  toggleReady: () => {
    soundEngine.playClick();
    getSocket().emit('room:toggleReady');
  },

  addBot: (difficulty = 'medium') => {
    soundEngine.playClick();
    getSocket().emit('room:addBot', { difficulty });
  },

  removeBot: (botId) => {
    soundEngine.playClick();
    getSocket().emit('room:removeBot', { botId });
  },

  kickPlayer: (targetPlayerId) => {
    soundEngine.playClick();
    getSocket().emit('room:kick', { targetPlayerId });
  },

  startGame: () => {
    soundEngine.playClick();
    getSocket().emit('room:startGame');
  },

  sendChat: (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    getSocket().emit('room:chat', { text: trimmed });
  },

  placeSettlement: (vertexId) => {
    getSocket().emit('game:placeSettlement', { vertexId });
  },

  placeRoad: (edgeId) => {
    getSocket().emit('game:placeRoad', { edgeId });
  },

  rollDice: () => {
    getSocket().emit('game:rollDice');
  },

  discardResources: (resources) => {
    soundEngine.playClick();
    getSocket().emit('game:discard', { resources });
  },

  moveRobber: (hexId) => {
    getSocket().emit('game:moveRobber', { hexId });
  },

  stealFrom: (targetPlayerId) => {
    soundEngine.playClick();
    getSocket().emit('game:stealFrom', { targetPlayerId });
  },

  buildRoad: (edgeId) => {
    getSocket().emit('game:buildRoad', { edgeId });
    set({ buildMode: 'none' });
  },

  buildSettlement: (vertexId) => {
    getSocket().emit('game:buildSettlement', { vertexId });
    set({ buildMode: 'none' });
  },

  upgradeCity: (vertexId) => {
    getSocket().emit('game:upgradeCity', { vertexId });
    set({ buildMode: 'none' });
  },

  buyDevCard: () => {
    soundEngine.playClick();
    getSocket().emit('game:buyDevCard');
  },

  playDevCard: (cardId) => {
    soundEngine.playClick();
    getSocket().emit('game:playDevCard', { cardId });
  },

  selectYearOfPlenty: (resources) => {
    soundEngine.playClick();
    getSocket().emit('game:selectYearOfPlenty', { resources });
  },

  selectMonopoly: (resource) => {
    soundEngine.playClick();
    getSocket().emit('game:selectMonopoly', { resource });
  },

  bankTrade: (give, giveAmount, receive) => {
    soundEngine.playClick();
    return getSocket().timeout(5000).emitWithAck('game:bankTrade', { give, giveAmount, receive });
  },

  createTradeOffer: (give, want, targetPlayerIds, counterOfId) => {
    soundEngine.playClick();
    return getSocket().timeout(5000).emitWithAck('game:createTradeOffer', {
      give,
      want,
      targetPlayerIds,
      counterOfId,
    });
  },

  respondTrade: (tradeId, response) => {
    soundEngine.playClick();
    getSocket().emit('game:respondTrade', { tradeId, response });
  },

  confirmTrade: (tradeId, acceptedByPlayerId) => {
    soundEngine.playClick();
    getSocket().emit('game:confirmTrade', { tradeId, acceptedByPlayerId });
  },

  cancelTrade: (tradeId) => {
    soundEngine.playClick();
    getSocket().emit('game:cancelTrade', { tradeId });
  },

  endTurn: () => {
    soundEngine.playClick();
    set({ buildMode: 'none' });
    getSocket().emit('game:endTurn');
  },

  rematch: () => {
    soundEngine.playClick();
    getSocket().emit('game:rematch');
  },
}));
