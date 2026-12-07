import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LeaderboardEntry, PlayerState } from '@catanible/shared';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SEED_ENTRIES: LeaderboardEntry[] = [
  { name: 'Klaus_Bot', avatar: '🦁', gamesPlayed: 42, wins: 24, totalVP: 386, elo: 1285 },
  { name: 'SettlerKing', avatar: '👑', gamesPlayed: 38, wins: 20, totalVP: 349, elo: 1240 },
  { name: 'OreWhale', avatar: '🐺', gamesPlayed: 31, wins: 15, totalVP: 281, elo: 1190 },
  { name: 'BrickRoad', avatar: '🦊', gamesPlayed: 29, wins: 13, totalVP: 254, elo: 1145 },
  { name: 'Aria_AI', avatar: '🦉', gamesPlayed: 35, wins: 15, totalVP: 302, elo: 1110 },
  { name: 'SheepBaron', avatar: '🐻', gamesPlayed: 24, wins: 9, totalVP: 208, elo: 1065 },
];

function resolveDefaultDataPath(): string {
  const volumePath = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (volumePath) return path.join(volumePath, 'leaderboard.json');

  // When running from server/src/storage -> ../../data/leaderboard.json
  // When running from server/dist -> ../data/leaderboard.json
  const devRoot = path.resolve(__dirname, '../..');
  if (fs.existsSync(path.join(devRoot, 'package.json'))) {
    return path.join(devRoot, 'data', 'leaderboard.json');
  }
  const distRoot = path.resolve(__dirname, '..');
  if (fs.existsSync(path.join(distRoot, 'package.json'))) {
    return path.join(distRoot, 'data', 'leaderboard.json');
  }
  return path.resolve(process.cwd(), 'server', 'data', 'leaderboard.json');
}

export class LeaderboardStore {
  private entries: Map<string, LeaderboardEntry> = new Map();
  private readonly filePath: string;
  private persistenceDisabled = false;

  constructor(filePath?: string) {
    this.filePath = filePath ?? resolveDefaultDataPath();
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as LeaderboardEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          for (const entry of parsed) {
            if (entry && typeof entry.name === 'string') {
              this.entries.set(entry.name, { ...entry });
            }
          }
          return;
        }
      }
    } catch (err) {
      console.warn('[LeaderboardStore] Failed to read leaderboard.json, using in-memory seed:', err);
    }

    for (const seed of DEFAULT_SEED_ENTRIES) {
      this.entries.set(seed.name, { ...seed });
    }
    this.save();
  }

  private save(): void {
    if (this.persistenceDisabled) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const data = JSON.stringify(this.getTop(500), null, 2);
      const temporaryPath = `${this.filePath}.tmp`;
      fs.writeFileSync(temporaryPath, data, 'utf-8');
      fs.renameSync(temporaryPath, this.filePath);
    } catch (err) {
      this.persistenceDisabled = true;
      console.warn('[LeaderboardStore] Failed to persist leaderboard.json, falling back to in-memory:', err);
    }
  }

  public getTop(limit = 50): LeaderboardEntry[] {
    return Array.from(this.entries.values())
      .sort((a, b) => b.elo - a.elo || b.wins - a.wins || b.totalVP - a.totalVP)
      .slice(0, limit)
      .map((entry) => ({ ...entry }));
  }

  public recordGameResult(players: PlayerState[], winnerId: string | null): void {
    if (!winnerId || players.length < 2) return;

    const currentElos = new Map<string, number>();
    for (const p of players) {
      const existing = this.entries.get(p.name);
      currentElos.set(p.id, existing ? existing.elo : 1000);
    }

    const n = players.length;
    const K = 32;

    for (const p of players) {
      // Update all human players, and also update seeded entries if they participated
      if (p.isBot && !this.entries.has(p.name)) {
        continue;
      }

      const myElo = currentElos.get(p.id) ?? 1000;
      let expectedSum = 0;
      for (const opp of players) {
        if (opp.id === p.id) continue;
        const oppElo = currentElos.get(opp.id) ?? 1000;
        expectedSum += 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
      }
      const expectedScore = expectedSum / (n - 1);
      const actualScore = p.id === winnerId ? 1 : 0;
      const newElo = Math.max(100, Math.round(myElo + K * (actualScore - expectedScore)));

      const prev = this.entries.get(p.name);
      const vp = p.visibleVP + p.hiddenVP;

      this.entries.set(p.name, {
        name: p.name,
        avatar: p.avatar || prev?.avatar || '🦊',
        gamesPlayed: (prev?.gamesPlayed ?? 0) + 1,
        wins: (prev?.wins ?? 0) + (p.id === winnerId ? 1 : 0),
        totalVP: (prev?.totalVP ?? 0) + vp,
        elo: newElo,
      });
    }

    this.save();
  }
}
