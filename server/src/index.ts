import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@catanible/shared';
import { RoomManager } from './rooms/RoomManager.js';
import { LeaderboardStore } from './storage/LeaderboardStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function findClientDistDir(): string | null {
  const candidates = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createServer(options?: { leaderboardPath?: string }) {
  const app = express();
  app.use(cors({ origin: '*' }));
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: '*' },
  });

  const leaderboardStore = new LeaderboardStore(options?.leaderboardPath);
  const roomManager = new RoomManager(io, leaderboardStore);

  io.on('connection', (socket) => {
    roomManager.registerSocket(socket);
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      rooms: roomManager.getRoomCount(),
      activeGames: roomManager.getActiveGameCount(),
      uptime: process.uptime(),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json(roomManager.getPublicRooms());
  });

  app.get('/api/leaderboard', (req, res) => {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, rawLimit) : 50;
    res.json(leaderboardStore.getTop(limit));
  });

  const clientDist = findClientDistDir();
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return { app, httpServer, io, roomManager, leaderboardStore };
}

const isMain =
  !process.env.VITEST &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const port = Number(process.env.PORT) || 3001;
  const { httpServer } = createServer();
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[Catanible Server] Listening on http://0.0.0.0:${port}`);
  });
}
