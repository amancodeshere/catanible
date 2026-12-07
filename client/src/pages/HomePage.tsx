import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight, BookOpen, Bot, Compass, Layers3, Lock, Plus, RefreshCw,
  Swords, Trophy, Users, Volume2, VolumeX,
} from 'lucide-react';
import { CUSTOM_MAP_TYPES, LARGE_MAP_TYPES, MAPS, type BotDifficulty, type TurnSpeed } from '@catanible/shared';
import { IslandPreview } from '../components/board/IslandPreview';
import { BrandMark } from '../components/icons/BrandMark';
import { useGameStore } from '../store/gameStore';

const MATCH_MODES = [
  { map: 'classic4p', title: 'Classic', description: '4 players · 10 victory points', icon: Compass },
  { map: 'duel1v1', title: 'Duel', description: '2 players · Head-to-head', icon: Swords },
  { map: 'expanded56p', title: 'Expansion', description: '5–6 players · Larger island', icon: Layers3 },
] as const;

const SPEED_LABELS: Record<TurnSpeed, string> = {
  veryFast: 'Very Fast (20s)',
  fast: 'Fast (30s)',
  medium: 'Medium (60s)',
  slow: 'Slow (120s)',
  unlimited: 'Unlimited',
};

const DIFFICULTIES: BotDifficulty[] = ['easy', 'medium', 'hard'];
const MAP_SIZES = [0, 60, 80, 100, 30, 19] as const;
const GALLERY_MAPS = [...LARGE_MAP_TYPES, ...CUSTOM_MAP_TYPES.filter((map) => !LARGE_MAP_TYPES.includes(map))];

export function HomePage() {
  const {
    playerName, playerAvatar, muted, connectionStatus, publicRooms, toggleMute, setScreen,
    setActiveModal, refreshRooms, createRoom, joinRoom, playVsBots, quickMatch,
  } = useGameStore();

  const [roomCode, setRoomCode] = useState('');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [mapSize, setMapSize] = useState<(typeof MAP_SIZES)[number]>(0);

  useEffect(() => {
    refreshRooms();
    const timer = window.setInterval(refreshRooms, 8000);
    return () => window.clearInterval(timer);
  }, [refreshRooms]);

  function handleJoin(event: FormEvent) {
    event.preventDefault();
    if (roomCode.trim()) joinRoom(roomCode.trim());
  }

  return (
    <div className="lobby-shell">
      <header className="lobby-header">
        <div className="lobby-header-inner">
          <a href="#play" className="lobby-brand">
            <BrandMark />
            <span>Catanible</span>
          </a>
          <nav className="lobby-nav" aria-label="Main navigation">
            <a href="#play" aria-current="page">Play</a>
            <a href="#custom-maps">Maps</a>
            <a href="#open-rooms">Rooms</a>
            <button type="button" onClick={() => setScreen('leaderboard')}>
              <Trophy size={16} /> Leaderboard
            </button>
            <button type="button" onClick={() => setActiveModal('rules')}>
              <BookOpen size={16} /> Rules
            </button>
          </nav>
          <div className="lobby-account">
            <span className="lobby-connection" data-state={connectionStatus}>{connectionStatus}</span>
            <button className="lobby-sound" type="button" onClick={toggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button className="lobby-profile" type="button" onClick={() => setActiveModal('profile')}
              aria-label={`Edit profile for ${playerName}`}>
              <span aria-hidden="true">{playerAvatar}</span>
              <span>{playerName}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="play" className="lobby-main">
        <div className="lobby-play-grid">
          <section className="lobby-feature" aria-labelledby="solo-title">
            <IslandPreview />
            <div className="lobby-feature-content">
              <h1 id="solo-title">Play vs Bots</h1>
              <p>Practice building, trading, and settling the island in a classic four-player match.</p>
              <div className="lobby-difficulty" role="group" aria-label="Bot difficulty">
                {DIFFICULTIES.map((level) => (
                  <button key={level} type="button" aria-pressed={difficulty === level}
                    onClick={() => setDifficulty(level)}>
                    {level}
                  </button>
                ))}
              </div>
              <button className="lobby-button lobby-button-gold" type="button"
                onClick={() => playVsBots(difficulty, 'classic4p')}>
                <Bot size={20} /> Start solo game <ArrowRight size={18} />
              </button>
            </div>
          </section>

          <section className="lobby-matchmaking" aria-labelledby="match-title">
            <h2 id="match-title">Quick match</h2>
            <p>Pick a map to find a table.</p>
            <div className="lobby-mode-list">
              {MATCH_MODES.map(({ map, title, description, icon: Icon }) => (
                <button key={map} type="button" className="lobby-mode" onClick={() => quickMatch(map)}>
                  <span className="lobby-mode-icon"><Icon size={22} /></span>
                  <span className="lobby-mode-text"><strong>{title}</strong><small>{description}</small></span>
                  <ArrowRight className="lobby-mode-arrow" size={17} />
                </button>
              ))}
            </div>
          </section>
        </div>

        <section id="custom-maps" className="lobby-maps" aria-labelledby="maps-title">
          <div className="lobby-map-heading">
            <h2 id="maps-title">Custom maps</h2>
            <div className="lobby-map-filters" role="group" aria-label="Map size">
              {MAP_SIZES.map((size) => (
                <button key={size} type="button" aria-pressed={size === mapSize} onClick={() => setMapSize(size)}>
                  {size ? `${size} tiles` : 'All sizes'}
                </button>
              ))}
            </div>
          </div>
          <div className="lobby-map-grid">
            {GALLERY_MAPS.filter((map) => !mapSize || MAPS[map].landHexes === mapSize).map((mapType) => {
              const map = MAPS[mapType];
              return (
                <article className="lobby-map" key={mapType}>
                  <div className="lobby-map-art" data-large={map.landHexes > 30}><IslandPreview mapType={mapType} variant="thumbnail" /></div>
                  <div className="lobby-map-content">
                    <div className="lobby-map-title">
                      <h3>{map.name}</h3>
                      <span>Up to {map.maxPlayers} players · {map.landHexes} tiles</span>
                    </div>
                    <p>{map.description}</p>
                    <div className="lobby-map-actions">
                      <button className="lobby-button lobby-button-green" type="button"
                        aria-label={`Play ${map.name} vs bots`} onClick={() => playVsBots(difficulty, mapType)}>
                        <Bot size={16} /> Play vs bots
                      </button>
                      <button className="lobby-button lobby-button-secondary" type="button"
                        aria-label={`Find or host a ${map.name} room`} onClick={() => quickMatch(mapType)}>
                        <Users size={16} /> Multiplayer
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section id="open-rooms" className="lobby-rooms" aria-labelledby="rooms-title">
          <div className="lobby-rooms-header">
            <div>
              <h2 id="rooms-title">Rooms</h2>
              <p>Join an open table or invite friends to yours.</p>
            </div>
            <div className="lobby-room-controls">
              <button className="lobby-button lobby-button-secondary" type="button"
                onClick={() => createRoom({ isPrivate: true })}>
                <Lock size={16} /> Private room
              </button>
              <button className="lobby-button lobby-button-green" type="button"
                onClick={() => createRoom({ isPrivate: false })}>
                <Plus size={17} /> Host public room
              </button>
            </div>
          </div>
          <div className="lobby-rooms-tools">
            <form className="lobby-join" onSubmit={handleJoin}>
              <label className="sr-only" htmlFor="room-code">Room code</label>
              <input id="room-code" value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                placeholder="Room code" maxLength={8} autoComplete="off" spellCheck={false} />
              <button className="lobby-button lobby-button-secondary" type="submit" disabled={!roomCode.trim()}>
                Join by code
              </button>
            </form>
            <button className="lobby-refresh" type="button" onClick={refreshRooms}>
              <RefreshCw size={15} /> <span>Refresh</span>
            </button>
          </div>
          {publicRooms.length === 0 ? (
            <div className="lobby-empty">
              <Users size={24} />
              <span>{connectionStatus === 'connected' ? 'No public rooms open yet.' : 'Waiting for the room list…'}</span>
            </div>
          ) : (
            <div className="lobby-table-scroll">
              <table className="lobby-table">
                <thead>
                  <tr>{['Room', 'Host', 'Map', 'Speed', 'VP', 'Players', 'Status', 'Action'].map((label) => (
                    <th key={label} scope="col">{label}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {publicRooms.map((room) => {
                    const full = room.playerCount >= room.maxPlayers;
                    const mapTitle = MAPS[room.mapType].name;
                    return (
                      <tr key={room.code}>
                        <td><strong>{room.name}</strong><small>#{room.code}</small></td>
                        <td>{room.hostName}</td>
                        <td>{mapTitle}</td>
                        <td>{SPEED_LABELS[room.turnSpeed]}</td>
                        <td>{room.vpToWin}</td>
                        <td>{room.playerCount}/{room.maxPlayers}</td>
                        <td><span className="lobby-room-status" data-started={room.started}>{room.started ? 'In game' : 'Open'}</span></td>
                        <td>
                          <button type="button" className="lobby-button lobby-button-secondary"
                            disabled={full && !room.started} onClick={() => joinRoom(room.code)}>
                            {room.started ? 'Rejoin' : full ? 'Full' : 'Join'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
