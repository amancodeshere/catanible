import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Crown,
  Lock,
  Play,
  Send,
  Settings,
  Unlock,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  PLAYER_COLORS,
  PLAYER_COLOR_HEX,
  type BoardLayout,
  type BotDifficulty,
  type MapType,
  type TurnSpeed,
} from '@catanible/shared';
import { useGameStore } from '../store/gameStore';

export const RoomLobbyPage: React.FC = () => {
  const {
    roomState,
    myPlayerId,
    chatMessages,
    leaveRoom,
    updateSettings,
    pickColor,
    toggleReady,
    addBot,
    removeBot,
    kickPlayer,
    startGame,
    sendChat,
    showToast,
  } = useGameStore();

  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const [botDiff, setBotDiff] = useState<BotDifficulty>('medium');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  if (!roomState) {
    return (
      <div className="min-h-screen bg-[#f0f6fc] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border-2 border-slate-200 p-8 text-center max-w-sm w-full shadow-sm">
          <p className="font-bold text-slate-700">Connecting to room...</p>
          <button
            type="button"
            onClick={leaveRoom}
            className="mt-4 px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 font-bold text-sm text-slate-800 cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const me = roomState.players.find((p) => p.id === myPlayerId) ?? null;
  const isHost = Boolean(me?.isHost);
  const takenColors = new Set(
    roomState.players.filter((p) => p.id !== myPlayerId).map((p) => p.color)
  );
  const emptySeatCount = Math.max(0, roomState.settings.maxPlayers - roomState.players.length);
  const canStart = isHost && roomState.players.length >= 2;

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/room/${roomState.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast('Invite link copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Room Code: ${roomState.code}`, 'info');
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendChat(chatText);
    setChatText('');
  };

  return (
    <div className="min-h-screen bg-[#f0f6fc] text-slate-800 flex flex-col">
      {/* Top Bar */}
      <header className="bg-gradient-to-r from-[#1971c2] via-[#1c7ed6] to-[#2ea3dd] text-white shadow-md border-b-4 border-[#145591]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={leaveRoom}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-sm flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Leave
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="text-xl font-black leading-none"
                  style={{ fontFamily: "'Nunito', sans-serif" }}
                >
                  {roomState.settings.roomName || 'Catanible Table'}
                </h1>
                {roomState.settings.isPrivate ? (
                  <Lock className="w-4 h-4 text-amber-300" />
                ) : (
                  <Unlock className="w-4 h-4 text-sky-200" />
                )}
              </div>
              <span className="text-xs text-sky-100 font-semibold">
                Waiting for players ({roomState.players.length}/{roomState.settings.maxPlayers})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-black/20 font-mono font-black tracking-widest text-sm">
              {roomState.code}
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-extrabold text-sm border-b-2 border-amber-600 flex items-center gap-1.5 transition cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy Invite'}
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Players & Start Controls */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-600" />
                <h2
                  className="text-lg font-black text-slate-900"
                  style={{ fontFamily: "'Nunito', sans-serif" }}
                >
                  Players
                </h2>
              </div>

              {isHost && emptySeatCount > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={botDiff}
                    onChange={(e) => setBotDiff(e.target.value as BotDifficulty)}
                    className="text-xs font-bold border-2 border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50"
                  >
                    <option value="easy">Easy Bot</option>
                    <option value="medium">Medium Bot</option>
                    <option value="hard">Hard Bot</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => addBot(botDiff)}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold border-b-2 border-sky-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    Add Bot
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3">
              {roomState.players.map((player) => {
                const isMe = player.id === myPlayerId;
                const palette = PLAYER_COLOR_HEX[player.color];

                return (
                  <div
                    key={player.id}
                    className={`rounded-xl border-2 p-3.5 transition ${
                      isMe ? 'border-sky-400 bg-sky-50/40' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl border-2 shadow-xs shrink-0"
                          style={{
                            backgroundColor: palette.light,
                            borderColor: palette.fill,
                          }}
                        >
                          {player.avatar}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-900 truncate">
                              {player.name}
                            </span>
                            {isMe && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-extrabold uppercase">
                                You
                              </span>
                            )}
                            {player.isHost && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase">
                                <Crown className="w-3 h-3" />
                                Host
                              </span>
                            )}
                            {player.isBot && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-extrabold uppercase">
                                <Bot className="w-3 h-3" />
                                {player.botDifficulty ?? 'medium'}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 font-semibold">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full border"
                              style={{ backgroundColor: palette.fill, borderColor: palette.stroke }}
                            />
                            <span>{palette.label}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                            player.ready || player.isHost || player.isBot
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {player.ready || player.isHost || player.isBot ? 'Ready' : 'Not Ready'}
                        </span>

                        {isHost && player.isBot && (
                          <button
                            type="button"
                            onClick={() => removeBot(player.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                            title="Remove Bot"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}

                        {isHost && !player.isBot && !isMe && (
                          <button
                            type="button"
                            onClick={() => kickPlayer(player.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                            title="Kick Player"
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Color Picker for Self */}
                    {isMe && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                          Color:
                        </span>
                        {PLAYER_COLORS.map((color) => {
                          const cHex = PLAYER_COLOR_HEX[color];
                          const taken = takenColors.has(color);
                          const selected = player.color === color;
                          return (
                            <button
                              key={color}
                              type="button"
                              disabled={taken}
                              onClick={() => pickColor(color)}
                              title={taken ? `${cHex.label} (taken)` : cHex.label}
                              className={`w-6 h-6 rounded-full border-2 transition ${
                                selected
                                  ? 'ring-2 ring-offset-1 ring-sky-500 scale-110'
                                  : taken
                                  ? 'opacity-25 cursor-not-allowed'
                                  : 'hover:scale-110 cursor-pointer'
                              }`}
                              style={{
                                backgroundColor: cHex.fill,
                                borderColor: cHex.stroke,
                              }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Empty Seats */}
              {Array.from({ length: emptySeatCount }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="rounded-xl border-2 border-dashed border-slate-300 p-3.5 flex items-center justify-between text-slate-400"
                >
                  <span className="text-sm font-bold">Open Seat — Invite a friend or add a bot</span>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => addBot(botDiff)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      + Bot
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Action Footer */}
            <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
              {isHost ? (
                <>
                  <span className="text-xs font-semibold text-slate-500">
                    {roomState.players.length < 2
                      ? 'Need at least 2 players to start.'
                      : 'All set! Start whenever you are ready.'}
                  </span>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={startGame}
                    className={`px-6 py-3 rounded-xl font-black text-base flex items-center gap-2 border-b-4 transition ${
                      canStart
                        ? 'bg-[#37b24d] hover:bg-[#2f9e44] text-white border-[#237032] cursor-pointer'
                        : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                    }`}
                    style={{ fontFamily: "'Nunito', sans-serif" }}
                  >
                    <Play className="w-5 h-5 fill-current" />
                    START GAME
                  </button>
                </>
              ) : (
                <>
                  <span className="text-xs font-semibold text-slate-500">
                    Waiting for host to start the match...
                  </span>
                  <button
                    type="button"
                    onClick={toggleReady}
                    className={`px-6 py-3 rounded-xl font-black text-sm border-b-4 transition cursor-pointer ${
                      me?.ready
                        ? 'bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-400'
                        : 'bg-[#37b24d] hover:bg-[#2f9e44] text-white border-[#237032]'
                    }`}
                  >
                    {me?.ready ? 'Cancel Ready' : 'Mark Ready'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Room Chat */}
          <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-4 flex flex-col h-64">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
              Lobby Chat
            </h3>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-sm">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No messages yet. Say hello!</p>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="leading-snug">
                    <span
                      className="font-extrabold mr-1.5"
                      style={{
                        color: msg.color ? PLAYER_COLOR_HEX[msg.color].fill : '#1c7ed6',
                      }}
                    >
                      {msg.playerName}:
                    </span>
                    <span className="text-slate-700">{msg.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="mt-2 flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Type a message..."
                maxLength={200}
                className="flex-1 px-3 py-2 rounded-xl border-2 border-slate-200 focus:border-sky-500 focus:outline-none text-sm"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Right: Game Settings */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-sky-600" />
                <h2
                  className="text-lg font-black text-slate-900"
                  style={{ fontFamily: "'Nunito', sans-serif" }}
                >
                  Game Settings
                </h2>
              </div>
              {!isHost && (
                <span className="text-[11px] font-bold uppercase text-slate-400">
                  Host Only
                </span>
              )}
            </div>

            {/* Room Name */}
            <div>
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                Room Name
              </label>
              <input
                type="text"
                disabled={!isHost}
                value={roomState.settings.roomName}
                onChange={(e) => updateSettings({ roomName: e.target.value })}
                maxLength={32}
                className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 text-sm font-bold disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            {/* Map Type */}
            <div>
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                Map
              </label>
              <select
                disabled={!isHost}
                value={roomState.settings.mapType}
                onChange={(e) => {
                  const mapType = e.target.value as MapType;
                  const maxPlayers = mapType === 'duel1v1' ? 2 : mapType === 'expanded56p' ? 6 : 4;
                  updateSettings({ mapType, maxPlayers });
                }}
                className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 text-sm font-bold bg-white disabled:bg-slate-50"
              >
                <option value="classic4p">Classic 4-Player (19 Hexes)</option>
                <option value="expanded56p">5-6 Player Expansion (30 Hexes)</option>
                <option value="duel1v1">1v1 Duel (Compact)</option>
              </select>
            </div>

            {/* Board Layout & Turn Speed */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                  Layout
                </label>
                <select
                  disabled={!isHost}
                  value={roomState.settings.boardLayout}
                  onChange={(e) => updateSettings({ boardLayout: e.target.value as BoardLayout })}
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 text-sm font-bold bg-white disabled:bg-slate-50"
                >
                  <option value="balanced">Balanced</option>
                  <option value="classic">Classic</option>
                  <option value="random">Random</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                  Turn Speed
                </label>
                <select
                  disabled={!isHost}
                  value={roomState.settings.turnSpeed}
                  onChange={(e) => updateSettings({ turnSpeed: e.target.value as TurnSpeed })}
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 text-sm font-bold bg-white disabled:bg-slate-50"
                >
                  <option value="veryFast">Very Fast (20s)</option>
                  <option value="fast">Fast (30s)</option>
                  <option value="medium">Medium (60s)</option>
                  <option value="slow">Slow (120s)</option>
                  <option value="unlimited">Unlimited</option>
                </select>
              </div>
            </div>

            {/* VP to Win & Discard Limit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                  VP to Win: <span className="text-sky-600">{roomState.settings.vpToWin}</span>
                </label>
                <input
                  type="range"
                  min={6}
                  max={15}
                  disabled={!isHost}
                  value={roomState.settings.vpToWin}
                  onChange={(e) => updateSettings({ vpToWin: Number(e.target.value) })}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 block mb-1">
                  Discard Limit
                </label>
                <select
                  disabled={!isHost}
                  value={roomState.settings.discardLimit}
                  onChange={(e) => updateSettings({ discardLimit: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 text-sm font-bold bg-white disabled:bg-slate-50"
                >
                  <option value={7}>7 Cards (Classic)</option>
                  <option value={9}>9 Cards</option>
                  <option value={11}>11 Cards</option>
                </select>
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              {(
                [
                  {
                    key: 'friendlyRobber',
                    label: 'Friendly Robber',
                    desc: 'Cannot rob players with 2 VP or less',
                  },
                  {
                    key: 'balancedDice',
                    label: 'Balanced Dice',
                    desc: '36-card dice deck for fair probability',
                  },
                  {
                    key: 'hideBankCards',
                    label: 'Hide Bank Counts',
                    desc: 'Hide exact remaining bank card totals',
                  },
                  {
                    key: 'isPrivate',
                    label: 'Private Room',
                    desc: 'Only joinable via room code or invite link',
                  },
                ] as const
              ).map(({ key, label, desc }) => (
                <label
                  key={key}
                  className={`flex items-center justify-between p-2.5 rounded-xl border border-slate-200 ${
                    isHost ? 'cursor-pointer hover:bg-slate-50' : 'opacity-80'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-slate-800">{label}</div>
                    <div className="text-xs text-slate-500">{desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isHost}
                    checked={roomState.settings[key]}
                    onChange={(e) => updateSettings({ [key]: e.target.checked })}
                    className="w-4 h-4 accent-sky-600"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
