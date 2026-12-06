import React, { useEffect, useState } from 'react';
import {
  Bot,
  BookOpen,
  Crown,
  Flame,
  Gamepad2,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { BotDifficulty, MapType, TurnSpeed } from '@catanible/shared';
import { useGameStore } from '../store/gameStore';
import { ResourceIcon } from '../components/icons/ResourceIcons';

const MAP_LABELS: Record<MapType, string> = {
  classic4p: 'Classic 4P',
  expanded56p: '5-6P Expansion',
  duel1v1: '1v1 Duel',
};

const SPEED_LABELS: Record<TurnSpeed, string> = {
  veryFast: 'Very Fast (20s)',
  fast: 'Fast (30s)',
  medium: 'Medium (60s)',
  slow: 'Slow (120s)',
  unlimited: 'Unlimited',
};

export const HomePage: React.FC = () => {
  const {
    playerName,
    playerAvatar,
    muted,
    connectionStatus,
    publicRooms,
    toggleMute,
    setScreen,
    setActiveModal,
    refreshRooms,
    createRoom,
    joinRoom,
    playVsBots,
    quickMatch,
  } = useGameStore();

  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');

  useEffect(() => {
    refreshRooms();
    const timer = setInterval(() => {
      refreshRooms();
    }, 8000);
    return () => clearInterval(timer);
  }, [refreshRooms]);

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    joinRoom(roomCodeInput);
  };

  const scrollToRooms = () => {
    const el = document.getElementById('open-rooms-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f0f6fc] text-slate-800 flex flex-col overflow-x-hidden">
      {/* Top Navbar */}
      <header className="bg-gradient-to-r from-[#1971c2] via-[#1c7ed6] to-[#2ea3dd] text-white shadow-md border-b-4 border-[#145591]">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            {/* Logo */}
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="flex items-center gap-2.5 group cursor-pointer shrink-0"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-400 border-2 border-amber-700 shadow-sm flex items-center justify-center transform group-hover:rotate-6 transition-transform shrink-0">
                <span className="text-lg sm:text-xl font-black text-amber-950">⬡</span>
              </div>
              <div className="text-left">
                <span
                  className="text-xl sm:text-2xl font-extrabold tracking-tight block leading-none whitespace-nowrap"
                  style={{ fontFamily: "'Nunito', sans-serif" }}
                >
                  Catanible
                </span>
                <span className="hidden sm:block text-[11px] text-sky-100 font-semibold tracking-wider uppercase whitespace-nowrap">
                  Online Settlers
                </span>
              </div>
            </button>

            {/* Nav Links */}
            <nav className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => setScreen('home')}
                className="px-3.5 py-2 rounded-lg bg-white/20 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                Play
              </button>
              <button
                type="button"
                onClick={scrollToRooms}
                className="px-3.5 py-2 rounded-lg hover:bg-white/15 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <Users className="w-4 h-4" />
                Rooms
              </button>
              <button
                type="button"
                onClick={() => setScreen('leaderboard')}
                className="px-3.5 py-2 rounded-lg hover:bg-white/15 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                Leaderboard
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('rules')}
                className="px-3.5 py-2 rounded-lg hover:bg-white/15 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                Rules
              </button>
            </nav>
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/15 text-xs font-semibold"
              title={`Server: ${connectionStatus}`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-emerald-400'
                    : connectionStatus === 'connecting'
                    ? 'bg-amber-300 animate-pulse'
                    : 'bg-rose-400'
                }`}
              />
              <span className="capitalize">{connectionStatus}</span>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-lg bg-white/15 hover:bg-white/25 transition cursor-pointer"
              title={muted ? 'Unmute sounds' : 'Mute sounds'}
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveModal('profile')}
              className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-white text-slate-800 font-bold text-sm shadow-sm hover:bg-sky-50 transition border-b-2 border-slate-300 cursor-pointer"
            >
              <span className="text-lg leading-none">{playerAvatar}</span>
              <span className="max-w-[110px] truncate">{playerName}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6">
        {/* Mobile Nav */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setScreen('leaderboard')}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-xs flex items-center gap-1.5 shrink-0"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('rules')}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-xs flex items-center gap-1.5 shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-600" />
            Rules
          </button>
        </div>

        {/* Hero & Quick Play */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Primary Play vs Bots Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-6 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -right-6 -top-6 opacity-10 pointer-events-none flex gap-2 rotate-12">
              <ResourceIcon type="lumber" size={64} />
              <ResourceIcon type="grain" size={64} />
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold uppercase tracking-wide mb-3">
                <Bot className="w-3.5 h-3.5" />
                Instant Solo Match
              </div>
              <h1
                className="text-3xl font-black text-slate-900 leading-tight"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                Build, Trade &amp; Conquer
              </h1>
              <p className="text-sm text-slate-600 mt-2">
                Jump straight into a 4-player island match against smart AI opponents, or host a custom table with friends.
              </p>

              {/* Difficulty selector */}
              <div className="mt-4">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1.5">
                  Bot Difficulty
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setBotDifficulty(diff)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-extrabold capitalize border-2 transition cursor-pointer ${
                        botDifficulty === diff
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => playVsBots(botDifficulty, 'classic4p')}
                className="w-full py-3.5 px-5 rounded-xl bg-[#37b24d] hover:bg-[#2f9e44] active:translate-y-0.5 text-white font-black text-base shadow-sm border-b-4 border-[#237032] flex items-center justify-center gap-2 transition cursor-pointer"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                <Bot className="w-5 h-5" />
                Play vs Bots
              </button>

              <button
                type="button"
                onClick={() => createRoom({ isPrivate: true })}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1c7ed6] hover:bg-[#1971c2] active:translate-y-0.5 text-white font-extrabold text-sm border-b-4 border-[#145591] flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                Create Private Room
              </button>
            </div>
          </div>

          {/* Right Quick Match Modes + Join by Code */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
              {/* Quick Match 4P */}
              <button
                type="button"
                onClick={() => quickMatch('classic4p')}
                className="bg-white hover:bg-sky-50/70 rounded-2xl border-2 border-slate-200 hover:border-sky-400 p-4 text-left flex flex-col justify-between shadow-sm transition group cursor-pointer"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <Zap className="w-5 h-5" />
                  </div>
                  <h2
                    className="font-black text-lg text-slate-900"
                    style={{ fontFamily: "'Nunito', sans-serif" }}
                  >
                    Quick Match 4P
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Classic 19-hex island. First to 10 Victory Points wins.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center text-xs font-extrabold text-sky-600">
                  Find Table →
                </span>
              </button>

              {/* 1v1 Duel */}
              <button
                type="button"
                onClick={() => quickMatch('duel1v1')}
                className="bg-white hover:bg-amber-50/70 rounded-2xl border-2 border-slate-200 hover:border-amber-400 p-4 text-left flex flex-col justify-between shadow-sm transition group cursor-pointer"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <Swords className="w-5 h-5" />
                  </div>
                  <h2
                    className="font-black text-lg text-slate-900"
                    style={{ fontFamily: "'Nunito', sans-serif" }}
                  >
                    1v1 Duel
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Fast head-to-head tactical duel on a compact board.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center text-xs font-extrabold text-amber-600">
                  Enter Duel →
                </span>
              </button>

              {/* 5-6P Expansion */}
              <button
                type="button"
                onClick={() => quickMatch('expanded56p')}
                className="bg-white hover:bg-purple-50/70 rounded-2xl border-2 border-slate-200 hover:border-purple-400 p-4 text-left flex flex-col justify-between shadow-sm transition group cursor-pointer"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    <Flame className="w-5 h-5" />
                  </div>
                  <h2
                    className="font-black text-lg text-slate-900"
                    style={{ fontFamily: "'Nunito', sans-serif" }}
                  >
                    5-6P Expansion
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Massive 30-hex archipelago for up to 6 players.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center text-xs font-extrabold text-purple-600">
                  Join Big Map →
                </span>
              </button>
            </div>

            {/* Join by Code + Create Public */}
            <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <form onSubmit={handleJoinByCode} className="flex items-center gap-2 flex-1">
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter Room Code (e.g. ABCD)"
                  maxLength={8}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none font-bold text-sm tracking-wider uppercase bg-slate-50"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm border-b-4 border-sky-800 transition cursor-pointer shrink-0"
                >
                  Join Code
                </button>
              </form>

              <div className="h-px sm:h-8 sm:w-px bg-slate-200" />

              <button
                type="button"
                onClick={() => createRoom({ isPrivate: false })}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-amber-950 font-extrabold text-sm border-b-4 border-amber-600 flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                Host Public Room
              </button>
            </div>
          </div>
        </section>

        {/* Open Rooms Table */}
        <section
          id="open-rooms-section"
          className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-sky-600" />
              <h2
                className="text-lg font-black text-slate-900"
                style={{ fontFamily: "'Nunito', sans-serif" }}
              >
                Open Rooms
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-xs font-extrabold">
                {publicRooms.length}
              </span>
            </div>

            <button
              type="button"
              onClick={refreshRooms}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          {publicRooms.length === 0 ? (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto mb-3">
                <Shield className="w-6 h-6" />
              </div>
              <p className="font-bold text-slate-700">No public rooms open right now</p>
              <p className="text-sm text-slate-500 mt-1">
                Host a public room or start an instant match against bots!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 bg-slate-50/50">
                    <th className="py-3 px-4">Room</th>
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4">Map</th>
                    <th className="py-3 px-4">Speed</th>
                    <th className="py-3 px-4">VP</th>
                    <th className="py-3 px-4">Players</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {publicRooms.map((room) => {
                    const isFull = room.playerCount >= room.maxPlayers;
                    return (
                      <tr key={room.code} className="hover:bg-sky-50/40 transition">
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-slate-900">{room.name}</div>
                          <div className="text-xs font-mono text-slate-500">#{room.code}</div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Crown className="w-3.5 h-3.5 text-amber-500" />
                            {room.hostName}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          {MAP_LABELS[room.mapType]}
                        </td>
                        <td className="py-3 px-4 text-slate-600 text-xs font-semibold">
                          {SPEED_LABELS[room.turnSpeed]}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-800">{room.vpToWin}</td>
                        <td className="py-3 px-4">
                          <span className="font-extrabold text-slate-800">
                            {room.playerCount}/{room.maxPlayers}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {room.started ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                              In Game
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                              Open
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {room.started ? (
                            <button
                              type="button"
                              onClick={() => joinRoom(room.code)}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-xs font-extrabold border-b-2 border-slate-900 cursor-pointer"
                            >
                              Spectate
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isFull}
                              onClick={() => joinRoom(room.code)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border-b-2 transition ${
                                isFull
                                  ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                                  : 'bg-[#37b24d] hover:bg-[#2f9e44] text-white border-[#237032] cursor-pointer'
                              }`}
                            >
                              {isFull ? 'Full' : 'Join'}
                            </button>
                          )}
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
};
