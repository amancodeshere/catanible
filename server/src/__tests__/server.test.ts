import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { io as ioc, type Socket } from 'socket.io-client';
import type {
  ChatMessage,
  ClientGameState,
  ClientToServerEvents,
  LeaderboardEntry,
  ServerToClientEvents,
} from '@catanible/shared';
import { createServer } from '../index.js';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function nextGameState(socket: ClientSocket): Promise<ClientGameState> {
  return new Promise((resolve) => socket.once('game:state', resolve));
}

describe('Catanible Server Integration', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let tmpLeaderboardPath = '';
  const sockets: ClientSocket[] = [];

  beforeAll(async () => {
    tmpLeaderboardPath = path.join(os.tmpdir(), `catanible-lb-${Date.now()}.json`);
    const { httpServer, io } = createServer({ leaderboardPath: tmpLeaderboardPath });

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => resolve());
    });

    const address = httpServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind server port');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;

    closeServer = async () => {
      for (const s of sockets) {
        s.disconnect();
      }
      await new Promise<void>((resolve) => io.close(() => resolve()));
      if (httpServer.listening) {
        await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      }
    };
  });

  afterAll(async () => {
    await closeServer();
    try {
      if (fs.existsSync(tmpLeaderboardPath)) {
        fs.unlinkSync(tmpLeaderboardPath);
      }
    } catch {
      // ignore cleanup errors
    }
  });

  it('GET /api/health returns server health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      rooms: number;
      activeGames: number;
      uptime: number;
    };
    expect(body.status).toBe('ok');
    expect(typeof body.rooms).toBe('number');
    expect(typeof body.activeGames).toBe('number');
    expect(typeof body.uptime).toBe('number');
  });

  it('GET /api/leaderboard returns seeded entries sorted by elo descending', async () => {
    const res = await fetch(`${baseUrl}/api/leaderboard`);
    expect(res.status).toBe(200);
    const entries = (await res.json()) as LeaderboardEntry[];
    expect(Array.isArray(entries)).toBe(true);
    expect(entries.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < entries.length; i++) {
      expect(entries[i - 1].elo).toBeGreaterThanOrEqual(entries[i].elo);
    }
  });

  it('GET /api/rooms returns public room list', async () => {
    const res = await fetch(`${baseUrl}/api/rooms`);
    expect(res.status).toBe(200);
    const rooms = await res.json();
    expect(Array.isArray(rooms)).toBe(true);
  });

  it('handles room:playVsBots, sanitized game:state, and room:chat', async () => {
    const client: ClientSocket = ioc(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    sockets.push(client);

    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', (err) => reject(err));
    });

    const joinedPromise = new Promise<{ code: string; playerId: string }>((resolve) => {
      client.once('room:joined', (data) => resolve(data));
    });

    const gameStatePromise = new Promise<ClientGameState>((resolve) => {
      client.once('game:state', (state) => resolve(state));
    });

    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const [joined, gameState] = await (async () => {
      try {
        client.emit('room:playVsBots', {
          playerName: 'TestSettler',
          avatar: '🦊',
          playerToken: 'token-test-1',
          difficulty: 'medium',
          mapType: 'classic4p',
        });
        return await Promise.all([joinedPromise, gameStatePromise]);
      } finally {
        random.mockRestore();
      }
    })();
    expect(joined.code).toMatch(/^[A-Z]{4}$/);
    expect(typeof joined.playerId).toBe('string');
    expect(gameState.players[0].isBot).toBe(true);
    expect(gameState.players.at(-1)?.id).toBe(joined.playerId);
    expect(gameState.activePlayerId).toBe(gameState.players[0].id);
    expect(gameState.roomCode).toBe(joined.code);
    expect(gameState.myPlayerId).toBe(joined.playerId);
    expect(gameState.players).toHaveLength(4);
    expect(gameState.players.filter((p) => p.isBot)).toHaveLength(3);
    expect(gameState.myResources).toBeDefined();
    expect(gameState.legalActions).toBeDefined();
    // Ensure opponent private hands are not exposed on public player objects
    const opponent = gameState.players.find((p) => p.id !== joined.playerId);
    expect(opponent).toBeDefined();
    expect('resources' in (opponent as unknown as Record<string, unknown>)).toBe(false);

    const chatPromise = new Promise<ChatMessage>((resolve) => {
      client.once('game:chat', (msg) => resolve(msg));
    });

    client.emit('room:chat', { text: 'Good luck everyone!' });
    const chatMsg = await chatPromise;
    expect(chatMsg.playerId).toBe(joined.playerId);
    expect(chatMsg.playerName).toBe('TestSettler');
    expect(chatMsg.text).toBe('Good luck everyone!');
  });

  it('auto-rolls after five seconds in unlimited games and cancels the timer after a manual roll', async () => {
    const [host, guest] = [0, 1].map((): ClientSocket => ioc(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    }));
    sockets.push(host, guest);
    try {
      await Promise.all([host, guest].map((socket) =>
        new Promise<void>((resolve) => socket.once('connect', resolve))));

      const created = new Promise<string>((resolve) => host.once('room:joined', ({ code }) => resolve(code)));
      host.emit('room:create', {
        playerName: 'Auto Roll Host', avatar: '🦊', playerToken: 'auto-roll-host',
        settings: { isPrivate: true, turnSpeed: 'unlimited' },
      });
      const joined = new Promise<void>((resolve) => guest.once('room:joined', () => resolve()));
      guest.emit('room:join', {
        code: await created, playerName: 'Auto Roll Guest', avatar: '🐺', playerToken: 'auto-roll-guest',
      });
      await joined;
      const ready = new Promise<void>((resolve) => {
        const onRoomState: ServerToClientEvents['room:state'] = (room) => {
          if (!room.players.some((player) => !player.isHost && player.ready)) return;
          guest.off('room:state', onRoomState);
          resolve();
        };
        guest.on('room:state', onRoomState);
      });
      guest.emit('room:toggleReady');
      await ready;

      const nextStates = () => Promise.all([nextGameState(host), nextGameState(guest)]);
      let updates = nextStates();
      host.emit('room:startGame');
      let [hostState, guestState] = await updates;
      const activeSocket = () => hostState.activePlayerId === hostState.myPlayerId ? host : guest;
      const activeState = () => activeSocket() === host ? hostState : guestState;
      expect(hostState.turnDeadline).toBeNull();

      for (let step = 0; step < 8; step++) {
        const { legalRoadEdgeIds, legalSettlementVertexIds } = activeState().legalActions;
        updates = nextStates();
        if (legalSettlementVertexIds.length) {
          activeSocket().emit('game:placeSettlement', { vertexId: legalSettlementVertexIds[0] });
        } else {
          activeSocket().emit('game:placeRoad', { edgeId: legalRoadEdgeIds[0] });
        }
        [hostState, guestState] = await updates;
      }

      expect(hostState.phase).toBe('PRE_ROLL');
      expect(hostState.stats.totalRolls).toBe(0);
      const deadline = hostState.turnDeadline!;
      expect(deadline - Date.now()).toBeGreaterThan(4700);
      expect(deadline - Date.now()).toBeLessThanOrEqual(5000);
      [hostState, guestState] = await nextStates();
      expect(Date.now()).toBeGreaterThanOrEqual(deadline);
      expect(hostState.stats.totalRolls).toBe(1);
      expect(guestState.lastDice).toEqual(hostState.lastDice);
      expect(hostState.turnDeadline).toBeNull();

      if (hostState.phase === 'MOVE_ROBBER') {
        updates = nextStates();
        activeSocket().emit('game:moveRobber', { hexId: activeState().legalActions.legalRobberHexIds[0] });
        [hostState, guestState] = await updates;
      }
      if (hostState.phase === 'STEAL') {
        updates = nextStates();
        activeSocket().emit('game:stealFrom', { targetPlayerId: activeState().stealCandidates[0] });
        [hostState, guestState] = await updates;
      }
      updates = nextStates();
      activeSocket().emit('game:endTurn');
      [hostState, guestState] = await updates;
      expect(hostState.phase).toBe('PRE_ROLL');
      const manualDeadline = hostState.turnDeadline!;
      updates = nextStates();
      activeSocket().emit('game:rollDice');
      [hostState, guestState] = await updates;
      expect(Date.now()).toBeLessThan(manualDeadline);
      expect(hostState.stats.totalRolls).toBe(2);

      const unexpectedState = vi.fn();
      host.on('game:state', unexpectedState);
      await delay(manualDeadline - Date.now() + 100);
      expect(unexpectedState).not.toHaveBeenCalled();
    } finally {
      host.disconnect();
      guest.disconnect();
    }
  }, 15000);
});
