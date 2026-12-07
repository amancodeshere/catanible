import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
});
