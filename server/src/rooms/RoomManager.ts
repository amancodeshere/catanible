import type { Server, Socket } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import {
  DEFAULT_GAME_SETTINGS,
  EMPTY_RESOURCES,
  MAPS,
  PLAYER_COLORS,
  RESOURCES,
  TURN_SPEED_SECONDS,
  applyAction,
  createInitialGameState,
  getLegalActions,
  isMapType,
  shuffleArray,
  toClientGameState,
  type BotDifficulty,
  type ChatMessage,
  type ClientToServerEvents,
  type GameAction,
  type GameActionResult,
  type GameSettings,
  type GameState,
  type MapType,
  type PlayerColor,
  type PlayerState,
  type ResourceMap,
  type RoomPlayer,
  type RoomState,
  type RoomSummary,
  type ServerToClientEvents,
} from '@catanible/shared';
import { BotAI } from '../bot/BotAI.js';
import type { LeaderboardStore } from '../storage/LeaderboardStore.js';

type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

interface InternalRoom {
  code: string;
  settings: GameSettings;
  players: RoomPlayer[];
  playerTokens: Map<string, string>; // playerToken -> playerId
  started: boolean;
  createdAt: number;
  game: GameState | null;
  leaderboardRecorded: boolean;
}

const BOT_PROFILES: Array<{ name: string; avatar: string }> = [
  { name: 'Bot_Klaus', avatar: '🦁' },
  { name: 'Bot_Aria', avatar: '🦉' },
  { name: 'Bot_Milo', avatar: '🐺' },
  { name: 'Bot_Soren', avatar: '🦅' },
  { name: 'Bot_Vera', avatar: '🦊' },
  { name: 'Bot_Zane', avatar: '🐲' },
];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const AUTO_ROLL_SECONDS = 5;

function buildRandomDiscard(player: PlayerState): ResourceMap {
  const discard = EMPTY_RESOURCES();
  const pool: ResourceMap = { ...player.resources };
  let remaining = player.mustDiscardCount;

  while (remaining > 0) {
    const available = RESOURCES.filter((r) => pool[r] > 0);
    if (available.length === 0) break;
    const pick = available[Math.floor(Math.random() * available.length)];
    pool[pick] -= 1;
    discard[pick] += 1;
    remaining -= 1;
  }

  return discard;
}

export class RoomManager {
  private rooms: Map<string, InternalRoom> = new Map();
  private socketToPlayer: Map<string, { roomCode: string; playerId: string }> = new Map();
  private playerToSocket: Map<string, string> = new Map(); // playerId -> socketId
  private turnTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private cleanupTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private readonly botAI = new BotAI();

  constructor(
    private readonly io: TypedIO,
    private readonly leaderboardStore: LeaderboardStore
  ) {}

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getActiveGameCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      if (room.started && room.game && room.game.phase !== 'GAME_OVER') {
        count += 1;
      }
    }
    return count;
  }

  public getPublicRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.settings.isPrivate) continue;
      const host = room.players.find((p) => p.isHost) ?? room.players[0];
      list.push({
        code: room.code,
        name: room.settings.roomName,
        hostName: host?.name ?? 'Host',
        playerCount: room.players.length,
        maxPlayers: room.settings.maxPlayers,
        mapType: room.settings.mapType,
        turnSpeed: room.settings.turnSpeed,
        vpToWin: room.settings.vpToWin,
        started: room.started,
        isPrivate: room.settings.isPrivate,
      });
    }
    return list.sort((a, b) => Number(a.started) - Number(b.started));
  }

  public registerSocket(socket: TypedSocket): void {
    socket.on('lobby:list', () => {
      socket.emit('lobby:rooms', this.getPublicRooms());
    });

    socket.on('room:create', (payload) => this.handleCreateRoom(socket, payload));
    socket.on('room:join', (payload) => this.handleJoinRoom(socket, payload));
    socket.on('room:rejoin', (payload) => this.handleRejoinRoom(socket, payload));
    socket.on('room:leave', () => this.handleLeaveRoom(socket));
    socket.on('room:updateSettings', (payload) => this.handleUpdateSettings(socket, payload));
    socket.on('room:pickColor', (payload) => this.handlePickColor(socket, payload));
    socket.on('room:toggleReady', () => this.handleToggleReady(socket));
    socket.on('room:addBot', (payload) => this.handleAddBot(socket, payload));
    socket.on('room:removeBot', (payload) => this.handleRemoveBot(socket, payload));
    socket.on('room:kick', (payload) => this.handleKick(socket, payload));
    socket.on('room:startGame', () => this.handleStartGame(socket));
    socket.on('room:playVsBots', (payload) => this.handlePlayVsBots(socket, payload));
    socket.on('room:quickMatch', (payload) => this.handleQuickMatch(socket, payload));
    socket.on('room:chat', (payload) => this.handleChat(socket, payload));

    // Game actions
    socket.on('game:placeSettlement', ({ vertexId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'PLACE_SETTLEMENT',
        playerId,
        vertexId,
      }))
    );
    socket.on('game:placeRoad', ({ edgeId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'PLACE_ROAD',
        playerId,
        edgeId,
      }))
    );
    socket.on('game:rollDice', () =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'ROLL_DICE',
        playerId,
      }))
    );
    socket.on('game:discard', ({ resources }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'DISCARD',
        playerId,
        resources,
      }))
    );
    socket.on('game:moveRobber', ({ hexId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'MOVE_ROBBER',
        playerId,
        hexId,
      }))
    );
    socket.on('game:stealFrom', ({ targetPlayerId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'STEAL_FROM',
        playerId,
        targetPlayerId,
      }))
    );
    socket.on('game:buildRoad', ({ edgeId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'BUILD_ROAD',
        playerId,
        edgeId,
      }))
    );
    socket.on('game:buildSettlement', ({ vertexId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'BUILD_SETTLEMENT',
        playerId,
        vertexId,
      }))
    );
    socket.on('game:upgradeCity', ({ vertexId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'UPGRADE_CITY',
        playerId,
        vertexId,
      }))
    );
    socket.on('game:buyDevCard', () =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'BUY_DEV_CARD',
        playerId,
      }))
    );
    socket.on('game:playDevCard', ({ cardId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'PLAY_DEV_CARD',
        playerId,
        cardId,
      }))
    );
    socket.on('game:selectYearOfPlenty', ({ resources }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'SELECT_YEAR_OF_PLENTY',
        playerId,
        resources,
      }))
    );
    socket.on('game:selectMonopoly', ({ resource }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'SELECT_MONOPOLY',
        playerId,
        resource,
      }))
    );
    socket.on('game:bankTrade', ({ give, giveAmount, receive }, reply) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'BANK_TRADE',
        playerId,
        give,
        giveAmount,
        receive,
      }), reply)
    );
    socket.on('game:createTradeOffer', ({ give, want, targetPlayerIds, counterOfId }, reply) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'CREATE_TRADE_OFFER',
        playerId,
        give,
        want,
        targetPlayerIds,
        counterOfId,
      }), reply)
    );
    socket.on('game:respondTrade', ({ tradeId, response }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'RESPOND_TRADE',
        playerId,
        tradeId,
        response,
      }))
    );
    socket.on('game:confirmTrade', ({ tradeId, acceptedByPlayerId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'CONFIRM_TRADE',
        playerId,
        tradeId,
        acceptedByPlayerId,
      }))
    );
    socket.on('game:cancelTrade', ({ tradeId }) =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'CANCEL_TRADE',
        playerId,
        tradeId,
      }))
    );
    socket.on('game:endTurn', () =>
      this.handleSocketAction(socket, (playerId) => ({
        type: 'END_TURN',
        playerId,
      }))
    );
    socket.on('game:rematch', () => this.handleRematch(socket));

    socket.on('disconnect', () => this.handleDisconnect(socket));
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return uuidv4().slice(0, 4).toUpperCase();
  }

  private firstAvailableColor(room: InternalRoom): PlayerColor {
    const taken = new Set(room.players.map((p) => p.color));
    return PLAYER_COLORS.find((c) => !taken.has(c)) ?? PLAYER_COLORS[0];
  }

  private sanitizeName(name: string): string {
    const trimmed = (name || '').trim().slice(0, 20);
    return trimmed || 'Settler';
  }

  private toRoomState(room: InternalRoom): RoomState {
    return {
      code: room.code,
      settings: { ...room.settings },
      players: room.players.map((p) => ({ ...p })),
      started: room.started,
      createdAt: room.createdAt,
    };
  }

  private broadcastLobby(): void {
    this.io.emit('lobby:rooms', this.getPublicRooms());
  }

  private broadcastRoomState(room: InternalRoom): void {
    this.io.to(room.code).emit('room:state', this.toRoomState(room));
  }

  private broadcastGameState(room: InternalRoom): void {
    if (!room.game) return;
    for (const p of room.players) {
      if (p.isBot) continue;
      const socketId = this.playerToSocket.get(p.id);
      if (!socketId) continue;
      const sock = this.io.sockets.sockets.get(socketId);
      if (sock) {
        sock.emit('game:state', toClientGameState(room.game, p.id));
      }
    }
  }

  private detachSocketFromCurrentRoom(socket: TypedSocket, removeFromWaitingRoom: boolean): void {
    const mapping = this.socketToPlayer.get(socket.id);
    if (!mapping) return;

    this.socketToPlayer.delete(socket.id);
    if (this.playerToSocket.get(mapping.playerId) === socket.id) {
      this.playerToSocket.delete(mapping.playerId);
    }
    socket.leave(mapping.roomCode);

    const room = this.rooms.get(mapping.roomCode);
    if (!room) return;

    if (removeFromWaitingRoom && !room.started) {
      this.removePlayerFromRoom(room, mapping.playerId);
    } else {
      const rp = room.players.find((p) => p.id === mapping.playerId);
      if (rp) rp.connected = false;
      if (room.game) {
        const gp = room.game.players.find((p) => p.id === mapping.playerId);
        if (gp) gp.connected = false;
      }
      this.broadcastRoomState(room);
      if (room.game) {
        this.broadcastGameState(room);
      }
      this.scheduleRoomCleanupIfEmpty(room);
    }
  }

  private removePlayerFromRoom(room: InternalRoom, playerId: string): void {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);

    for (const [token, pId] of room.playerTokens.entries()) {
      if (pId === playerId) {
        room.playerTokens.delete(token);
      }
    }

    const humanCount = room.players.filter((p) => !p.isBot).length;
    if (humanCount === 0) {
      this.destroyRoom(room.code);
      return;
    }

    if (removed.isHost) {
      const nextHost = room.players.find((p) => !p.isBot);
      if (nextHost) nextHost.isHost = true;
    }

    this.broadcastRoomState(room);
    this.broadcastLobby();
  }

  private scheduleRoomCleanupIfEmpty(room: InternalRoom): void {
    const anyHumanConnected = room.players.some((p) => !p.isBot && p.connected);
    if (anyHumanConnected) {
      const existing = this.cleanupTimers.get(room.code);
      if (existing) {
        clearTimeout(existing);
        this.cleanupTimers.delete(room.code);
      }
      return;
    }

    if (this.cleanupTimers.has(room.code)) return;
    const timer = setTimeout(() => {
      this.cleanupTimers.delete(room.code);
      const current = this.rooms.get(room.code);
      if (!current) return;
      const stillConnected = current.players.some((p) => !p.isBot && p.connected);
      if (!stillConnected) {
        this.destroyRoom(current.code);
      }
    }, 60_000);
    this.cleanupTimers.set(room.code, timer);
  }

  private destroyRoom(roomCode: string): void {
    this.botAI.cancelRoom(roomCode);
    const turnTimer = this.turnTimers.get(roomCode);
    if (turnTimer) {
      clearTimeout(turnTimer);
      this.turnTimers.delete(roomCode);
    }
    const cleanupTimer = this.cleanupTimers.get(roomCode);
    if (cleanupTimer) {
      clearTimeout(cleanupTimer);
      this.cleanupTimers.delete(roomCode);
    }
    this.rooms.delete(roomCode);
    this.broadcastLobby();
  }

  private createRoomInternal(
    socket: TypedSocket,
    playerName: string,
    avatar: string,
    playerToken: string,
    partialSettings?: Partial<GameSettings>
  ): { room: InternalRoom; player: RoomPlayer } {
    this.detachSocketFromCurrentRoom(socket, true);

    const mapType = isMapType(partialSettings?.mapType) ? partialSettings.mapType : DEFAULT_GAME_SETTINGS.mapType;
    const maxPlayers = partialSettings?.maxPlayers ?? MAPS[mapType].maxPlayers;

    const settings: GameSettings = {
      ...DEFAULT_GAME_SETTINGS,
      ...partialSettings,
      mapType,
      maxPlayers,
      roomName:
        (partialSettings?.roomName || '').trim().slice(0, 32) ||
        `${this.sanitizeName(playerName)}'s Table`,
    };

    const code = this.generateRoomCode();
    const playerId = uuidv4();
    const player: RoomPlayer = {
      id: playerId,
      name: this.sanitizeName(playerName),
      avatar: avatar || '🦊',
      color: PLAYER_COLORS[0],
      isHost: true,
      isBot: false,
      ready: true,
      connected: true,
    };

    const room: InternalRoom = {
      code,
      settings,
      players: [player],
      playerTokens: new Map([[playerToken || playerId, playerId]]),
      started: false,
      createdAt: Date.now(),
      game: null,
      leaderboardRecorded: false,
    };

    this.rooms.set(code, room);
    this.attachSocket(socket, room, player.id);

    return { room, player };
  }

  private attachSocket(socket: TypedSocket, room: InternalRoom, playerId: string): void {
    const oldSocketId = this.playerToSocket.get(playerId);
    if (oldSocketId && oldSocketId !== socket.id) {
      this.socketToPlayer.delete(oldSocketId);
      const oldSock = this.io.sockets.sockets.get(oldSocketId);
      oldSock?.leave(room.code);
    }

    this.socketToPlayer.set(socket.id, { roomCode: room.code, playerId });
    this.playerToSocket.set(playerId, socket.id);
    socket.join(room.code);

    const cleanup = this.cleanupTimers.get(room.code);
    if (cleanup) {
      clearTimeout(cleanup);
      this.cleanupTimers.delete(room.code);
    }
  }

  private handleCreateRoom(
    socket: TypedSocket,
    payload: {
      playerName: string;
      avatar: string;
      playerToken: string;
      settings?: Partial<GameSettings>;
    }
  ): void {
    const { room, player } = this.createRoomInternal(
      socket,
      payload.playerName,
      payload.avatar,
      payload.playerToken,
      payload.settings
    );

    socket.emit('room:joined', { code: room.code, playerId: player.id });
    this.broadcastRoomState(room);
    this.broadcastLobby();
  }

  private handleJoinRoom(
    socket: TypedSocket,
    payload: {
      code: string;
      playerName: string;
      avatar: string;
      playerToken: string;
    }
  ): void {
    const code = (payload.code || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      socket.emit('game:error', { message: `Room "${code}" not found.` });
      return;
    }

    // If this token already belongs to the room, treat as rejoin
    const existingPlayerId = payload.playerToken
      ? room.playerTokens.get(payload.playerToken)
      : undefined;
    if (existingPlayerId) {
      this.rejoinExistingPlayer(socket, room, existingPlayerId, payload.playerName, payload.avatar);
      return;
    }

    if (room.started) {
      socket.emit('game:error', { message: 'Game has already started.' });
      return;
    }
    if (room.players.length >= room.settings.maxPlayers) {
      socket.emit('game:error', { message: 'Room is full.' });
      return;
    }

    this.detachSocketFromCurrentRoom(socket, true);

    const playerId = uuidv4();
    const player: RoomPlayer = {
      id: playerId,
      name: this.sanitizeName(payload.playerName),
      avatar: payload.avatar || '🐺',
      color: this.firstAvailableColor(room),
      isHost: false,
      isBot: false,
      ready: false,
      connected: true,
    };

    room.players.push(player);
    if (payload.playerToken) {
      room.playerTokens.set(payload.playerToken, playerId);
    }
    this.attachSocket(socket, room, playerId);

    socket.emit('room:joined', { code: room.code, playerId });
    this.broadcastRoomState(room);
    this.broadcastLobby();
  }

  private handleRejoinRoom(
    socket: TypedSocket,
    payload: {
      code: string;
      playerToken: string;
      playerName: string;
      avatar: string;
    }
  ): void {
    const code = (payload.code || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      socket.emit('game:error', { message: `Room "${code}" no longer exists.` });
      return;
    }

    const playerId = room.playerTokens.get(payload.playerToken);
    if (!playerId) {
      socket.emit('game:error', { message: 'Session expired. Please join the room again.' });
      return;
    }

    this.rejoinExistingPlayer(socket, room, playerId, payload.playerName, payload.avatar);
  }

  private rejoinExistingPlayer(
    socket: TypedSocket,
    room: InternalRoom,
    playerId: string,
    playerName: string,
    avatar: string
  ): void {
    const rp = room.players.find((p) => p.id === playerId);
    if (!rp) {
      socket.emit('game:error', { message: 'Player seat not found in room.' });
      return;
    }

    this.detachSocketFromCurrentRoom(socket, false);

    rp.connected = true;
    if (playerName) rp.name = this.sanitizeName(playerName);
    if (avatar) rp.avatar = avatar;

    if (room.game) {
      const gp = room.game.players.find((p) => p.id === playerId);
      if (gp) {
        gp.connected = true;
        gp.name = rp.name;
        gp.avatar = rp.avatar;
      }
    }

    this.attachSocket(socket, room, playerId);
    socket.emit('room:joined', { code: room.code, playerId });
    this.broadcastRoomState(room);
    if (room.game) {
      socket.emit('game:state', toClientGameState(room.game, playerId));
      this.broadcastGameState(room);
    }
  }

  private handleLeaveRoom(socket: TypedSocket): void {
    const mapping = this.socketToPlayer.get(socket.id);
    if (!mapping) return;
    const room = this.rooms.get(mapping.roomCode);

    this.socketToPlayer.delete(socket.id);
    if (this.playerToSocket.get(mapping.playerId) === socket.id) {
      this.playerToSocket.delete(mapping.playerId);
    }
    socket.leave(mapping.roomCode);

    if (!room) return;

    if (!room.started) {
      this.removePlayerFromRoom(room, mapping.playerId);
    } else {
      const rp = room.players.find((p) => p.id === mapping.playerId);
      if (rp) rp.connected = false;
      if (room.game) {
        const gp = room.game.players.find((p) => p.id === mapping.playerId);
        if (gp) gp.connected = false;
      }
      const anyConnected = room.players.some((p) => !p.isBot && p.connected);
      if (!anyConnected) {
        this.destroyRoom(room.code);
      } else {
        this.broadcastRoomState(room);
        this.broadcastGameState(room);
      }
    }
  }

  private getRoomAndPlayer(
    socket: TypedSocket
  ): { room: InternalRoom; player: RoomPlayer } | null {
    const mapping = this.socketToPlayer.get(socket.id);
    if (!mapping) return null;
    const room = this.rooms.get(mapping.roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return null;
    return { room, player };
  }

  private handleUpdateSettings(socket: TypedSocket, payload: Partial<GameSettings>): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!player.isHost || room.started) return;

    const nextMapType = isMapType(payload.mapType) ? payload.mapType : room.settings.mapType;
    const defaultMax = MAPS[nextMapType].maxPlayers;
    const nextMax =
      payload.maxPlayers ??
      (nextMapType !== room.settings.mapType
        ? defaultMax
        : room.settings.maxPlayers);

    room.settings = {
      ...room.settings,
      ...payload,
      mapType: nextMapType,
      maxPlayers: Math.max(room.players.length, Math.min(6, Math.max(2, nextMax))),
      vpToWin: Math.min(15, Math.max(5, payload.vpToWin ?? room.settings.vpToWin)),
      discardLimit: Math.min(12, Math.max(5, payload.discardLimit ?? room.settings.discardLimit)),
      roomName:
        payload.roomName !== undefined
          ? payload.roomName.trim().slice(0, 32) || room.settings.roomName
          : room.settings.roomName,
    };

    this.broadcastRoomState(room);
    this.broadcastLobby();
  }

  private handlePickColor(socket: TypedSocket, payload: { color: PlayerColor }): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.started) return;

    const taken = room.players.some((p) => p.id !== player.id && p.color === payload.color);
    if (taken) {
      socket.emit('game:error', { message: 'That color is already taken.' });
      return;
    }

    player.color = payload.color;
    this.broadcastRoomState(room);
  }

  private handleToggleReady(socket: TypedSocket): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (room.started) return;

    player.ready = !player.ready;
    this.broadcastRoomState(room);
  }

  private addBotToRoom(room: InternalRoom, difficulty: BotDifficulty = 'medium'): boolean {
    if (room.players.length >= room.settings.maxPlayers) return false;
    const usedNames = new Set(room.players.map((p) => p.name));
    const profile =
      BOT_PROFILES.find((b) => !usedNames.has(b.name)) ?? {
        name: `Bot_${room.players.length + 1}`,
        avatar: '🤖',
      };

    room.players.push({
      id: uuidv4(),
      name: profile.name,
      avatar: profile.avatar,
      color: this.firstAvailableColor(room),
      isHost: false,
      isBot: true,
      botDifficulty: difficulty,
      ready: true,
      connected: true,
    });
    return true;
  }

  private handleAddBot(socket: TypedSocket, payload?: { difficulty?: BotDifficulty }): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!player.isHost || room.started) return;

    if (!this.addBotToRoom(room, payload?.difficulty ?? 'medium')) {
      socket.emit('game:error', { message: 'Room is already full.' });
      return;
    }

    this.broadcastRoomState(room);
    this.broadcastLobby();
  }

  private handleRemoveBot(socket: TypedSocket, payload: { botId: string }): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!player.isHost || room.started) return;

    const idx = room.players.findIndex((p) => p.id === payload.botId && p.isBot);
    if (idx === -1) return;
    room.players.splice(idx, 1);

    this.broadcastRoomState(room);
    this.broadcastLobby();
  }

  private handleKick(socket: TypedSocket, payload: { targetPlayerId: string }): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!player.isHost || room.started) return;
    if (payload.targetPlayerId === player.id) return;

    const target = room.players.find((p) => p.id === payload.targetPlayerId);
    if (!target) return;

    const targetSocketId = this.playerToSocket.get(target.id);
    if (targetSocketId) {
      const targetSock = this.io.sockets.sockets.get(targetSocketId);
      if (targetSock) {
        targetSock.emit('room:kicked', { reason: 'Removed by room host.' });
        targetSock.leave(room.code);
      }
      this.socketToPlayer.delete(targetSocketId);
      this.playerToSocket.delete(target.id);
    }

    this.removePlayerFromRoom(room, target.id);
  }

  private startGameForRoom(room: InternalRoom): void {
    room.started = true;
    room.leaderboardRecorded = false;
    const turnOrder = shuffleArray(room.players);
    room.game = createInitialGameState(uuidv4(), room.code, turnOrder, room.settings);
    this.refreshTurnTimer(room);
    this.broadcastRoomState(room);
    this.broadcastGameState(room);
    this.broadcastLobby();
    this.scheduleBots(room);
  }

  private handleStartGame(socket: TypedSocket): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    if (!player.isHost) {
      socket.emit('game:error', { message: 'Only the host can start the game.' });
      return;
    }
    if (room.started) return;
    if (room.players.length < 2) {
      socket.emit('game:error', { message: 'Need at least 2 players to start.' });
      return;
    }

    this.startGameForRoom(room);
  }

  private handlePlayVsBots(
    socket: TypedSocket,
    payload: {
      playerName: string;
      avatar: string;
      playerToken: string;
      difficulty?: BotDifficulty;
      mapType?: MapType;
    }
  ): void {
    const mapType = isMapType(payload.mapType) ? payload.mapType : DEFAULT_GAME_SETTINGS.mapType;
    const { maxPlayers } = MAPS[mapType];

    const { room, player } = this.createRoomInternal(
      socket,
      payload.playerName,
      payload.avatar,
      payload.playerToken,
      {
        mapType,
        maxPlayers,
        isPrivate: true,
        roomName: `${this.sanitizeName(payload.playerName)} vs Bots`,
      }
    );

    const difficulty = payload.difficulty ?? 'medium';
    while (room.players.length < maxPlayers) {
      this.addBotToRoom(room, difficulty);
    }

    socket.emit('room:joined', { code: room.code, playerId: player.id });
    this.startGameForRoom(room);
  }

  private handleQuickMatch(
    socket: TypedSocket,
    payload: {
      playerName: string;
      avatar: string;
      playerToken: string;
      mapType?: MapType;
    }
  ): void {
    const targetMap = isMapType(payload.mapType) ? payload.mapType : undefined;
    for (const room of this.rooms.values()) {
      if (room.started || room.settings.isPrivate) continue;
      if (room.players.length >= room.settings.maxPlayers) continue;
      if (targetMap && room.settings.mapType !== targetMap) continue;

      this.handleJoinRoom(socket, {
        code: room.code,
        playerName: payload.playerName,
        avatar: payload.avatar,
        playerToken: payload.playerToken,
      });
      return;
    }

    this.handleCreateRoom(socket, {
      playerName: payload.playerName,
      avatar: payload.avatar,
      playerToken: payload.playerToken,
      settings: {
        mapType: targetMap ?? 'classic4p',
        isPrivate: false,
      },
    });
  }

  private handleChat(socket: TypedSocket, payload: { text: string }): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room, player } = ctx;
    const text = (payload.text || '').trim().slice(0, 300);
    if (!text) return;

    const msg: ChatMessage = {
      id: uuidv4(),
      timestamp: Date.now(),
      playerId: player.id,
      playerName: player.name,
      color: player.color,
      text,
    };

    this.io.to(room.code).emit('game:chat', msg);
  }

  private handleSocketAction(
    socket: TypedSocket,
    buildAction: (playerId: string) => GameAction,
    reply?: (result: GameActionResult) => void
  ): void {
    const ctx = this.getRoomAndPlayer(socket);
    const result = ctx?.room.game
      ? this.dispatchGameAction(ctx.room, buildAction(ctx.player.id))
      : { ok: false, error: 'Game has not started yet.' };
    if (typeof reply === 'function') {
      reply(result);
    } else if (result.error) {
      socket.emit('game:error', { message: result.error });
    }
  }

  private dispatchGameAction(
    room: InternalRoom,
    action: GameAction
  ): GameActionResult {
    if (!room.game) return { ok: false, error: 'No active game.' };

    const prevPhase = room.game.phase;
    const prevActive = room.game.activePlayerId;

    const { state, error } = applyAction(room.game, action);
    if (error) {
      return { ok: false, error };
    }

    room.game = state;

    if (state.phase === 'GAME_OVER') {
      this.clearTurnTimer(room.code);
      this.botAI.cancelRoom(room.code);
      if (!room.leaderboardRecorded) {
        room.leaderboardRecorded = true;
        this.leaderboardStore.recordGameResult(state.players, state.winnerId);
      }
    } else if (state.phase !== prevPhase || state.activePlayerId !== prevActive) {
      this.refreshTurnTimer(room);
    }

    this.broadcastGameState(room);

    if (state.phase !== 'GAME_OVER') {
      this.scheduleBots(room);
    }

    return { ok: true };
  }

  private scheduleBots(room: InternalRoom): void {
    this.botAI.scheduleStep(
      room.code,
      () => this.rooms.get(room.code)?.game ?? null,
      (action) => {
        const latestRoom = this.rooms.get(room.code);
        if (!latestRoom || !latestRoom.game) return;
        this.dispatchGameAction(latestRoom, action);
      }
    );
  }

  private clearTurnTimer(roomCode: string): void {
    const existing = this.turnTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      this.turnTimers.delete(roomCode);
    }
  }

  private refreshTurnTimer(room: InternalRoom): void {
    this.clearTurnTimer(room.code);
    const game = room.game;
    if (!game || game.phase === 'GAME_OVER') return;

    const humanCanRoll = game.phase === 'PRE_ROLL' &&
      game.players.some((player) => player.id === game.activePlayerId && !player.isBot);
    const seconds = humanCanRoll ? AUTO_ROLL_SECONDS : TURN_SPEED_SECONDS[room.settings.turnSpeed];
    if (seconds <= 0) {
      game.turnDeadline = null;
      return;
    }

    game.turnDeadline = Date.now() + seconds * 1000;
    const expectedTurn = game.turnNumber;
    const expectedPhase = game.phase;
    const expectedActive = game.activePlayerId;

    const timer = setTimeout(() => {
      if (this.turnTimers.get(room.code) !== timer) return;
      this.turnTimers.delete(room.code);
      const currentRoom = this.rooms.get(room.code);
      if (!currentRoom || !currentRoom.game) return;
      const g = currentRoom.game;
      if (
        g.phase === 'GAME_OVER' ||
        g.turnNumber !== expectedTurn ||
        g.phase !== expectedPhase ||
        g.activePlayerId !== expectedActive
      ) {
        return;
      }

      this.handleTurnTimeout(currentRoom);
    }, seconds * 1000);

    this.turnTimers.set(room.code, timer);
  }

  private handleTurnTimeout(room: InternalRoom): void {
    const game = room.game;
    if (!game || game.phase === 'GAME_OVER') return;

    if (game.phase === 'DISCARD') {
      for (const p of game.players) {
        if (p.mustDiscardCount > 0 && !p.hasDiscarded) {
          this.dispatchGameAction(room, {
            type: 'DISCARD',
            playerId: p.id,
            resources: buildRandomDiscard(p),
          });
        }
      }
      return;
    }

    const activeId = game.activePlayerId;
    const legal = getLegalActions(game, activeId);
    let fallback: GameAction | null = null;

    switch (game.phase) {
      case 'SETUP_SETTLEMENT_1':
      case 'SETUP_SETTLEMENT_2':
        if (legal.legalSettlementVertexIds.length > 0) {
          fallback = {
            type: 'PLACE_SETTLEMENT',
            playerId: activeId,
            vertexId: legal.legalSettlementVertexIds[0],
          };
        }
        break;
      case 'SETUP_ROAD_1':
      case 'SETUP_ROAD_2':
        if (legal.legalRoadEdgeIds.length > 0) {
          fallback = {
            type: 'PLACE_ROAD',
            playerId: activeId,
            edgeId: legal.legalRoadEdgeIds[0],
          };
        }
        break;
      case 'PRE_ROLL':
        if (legal.canRoll) {
          fallback = { type: 'ROLL_DICE', playerId: activeId };
        }
        break;
      case 'MOVE_ROBBER':
        if (legal.legalRobberHexIds.length > 0) {
          fallback = {
            type: 'MOVE_ROBBER',
            playerId: activeId,
            hexId: legal.legalRobberHexIds[0],
          };
        }
        break;
      case 'STEAL':
        if (game.stealCandidates.length > 0) {
          fallback = {
            type: 'STEAL_FROM',
            playerId: activeId,
            targetPlayerId: game.stealCandidates[0],
          };
        }
        break;
      case 'ROAD_BUILDING':
        if (legal.legalRoadEdgeIds.length > 0) {
          fallback = {
            type: 'BUILD_ROAD',
            playerId: activeId,
            edgeId: legal.legalRoadEdgeIds[0],
          };
        }
        break;
      case 'YEAR_OF_PLENTY': {
        const available = RESOURCES.filter((r) => game.bank[r] > 0);
        const r1 = available[0] ?? 'lumber';
        const r2 = available[1] ?? r1;
        fallback = { type: 'SELECT_YEAR_OF_PLENTY', playerId: activeId, resources: [r1, r2] };
        break;
      }
      case 'MONOPOLY':
        fallback = { type: 'SELECT_MONOPOLY', playerId: activeId, resource: 'ore' };
        break;
      case 'MAIN':
        if (legal.canEndTurn) {
          fallback = { type: 'END_TURN', playerId: activeId };
        }
        break;
    }

    if (fallback) {
      this.dispatchGameAction(room, fallback);
    }
  }

  private handleRematch(socket: TypedSocket): void {
    const ctx = this.getRoomAndPlayer(socket);
    if (!ctx) return;
    const { room } = ctx;
    if (!room.started) return;

    this.botAI.cancelRoom(room.code);
    this.clearTurnTimer(room.code);
    this.startGameForRoom(room);
  }

  private handleDisconnect(socket: TypedSocket): void {
    this.detachSocketFromCurrentRoom(socket, false);
  }
}
