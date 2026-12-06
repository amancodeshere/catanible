import React, { useEffect, useRef, useState } from 'react';
import { PLAYER_COLOR_HEX, RESOURCES } from '@catanible/shared';
import { MessageSquare, ScrollText, Send } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ResourceIcon } from '../icons/ResourceIcons';

const QUICK_CHATS = ['GG', '🤝', '😈', '🎲'];

export const GameLogChat: React.FC = () => {
  const gameState = useGameStore((s) => s.gameState);
  const chatMessages = useGameStore((s) => s.chatMessages);
  const sendChat = useGameStore((s) => s.sendChat);

  const [tab, setTab] = useState<'log' | 'chat'>('log');
  const [chatInput, setChatInput] = useState('');
  const [unreadChat, setUnreadChat] = useState(0);

  const logEndRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const prevChatLenRef = useRef(chatMessages.length);

  const logs = gameState?.logs ?? [];

  useEffect(() => {
    if (tab === 'log') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, tab]);

  useEffect(() => {
    if (chatMessages.length > prevChatLenRef.current) {
      if (tab === 'chat') {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      } else {
        setUnreadChat((c) => c + (chatMessages.length - prevChatLenRef.current));
      }
    }
    prevChatLenRef.current = chatMessages.length;
  }, [chatMessages.length, tab]);

  const handleSelectTab = (next: 'log' | 'chat') => {
    setTab(next);
    if (next === 'chat') {
      setUnreadChat(0);
      window.setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 30);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    sendChat(trimmed);
    setChatInput('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-slate-800 bg-slate-900/95 overflow-hidden">
      {/* Tabs */}
      <div className="flex items-center border-b border-slate-800 bg-slate-950/60 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectTab('log')}
          className={[
            'flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-extrabold transition cursor-pointer border-b-2',
            tab === 'log'
              ? 'border-amber-400 text-amber-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-slate-200',
          ].join(' ')}
        >
          <ScrollText className="w-3.5 h-3.5" />
          <span>Game Log</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectTab('chat')}
          className={[
            'flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-extrabold transition cursor-pointer border-b-2 relative',
            tab === 'chat'
              ? 'border-amber-400 text-amber-300 bg-slate-900/80'
              : 'border-transparent text-slate-400 hover:text-slate-200',
          ].join(' ')}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Chat</span>
          {unreadChat > 0 && (
            <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black">
              {unreadChat}
            </span>
          )}
        </button>
      </div>

      {/* Feed */}
      {tab === 'log' ? (
        <div className="flex-1 min-h-0 overflow-y-auto catan-scroll p-2.5 space-y-1.5">
          {logs.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-6">
              Game events will appear here...
            </div>
          ) : (
            logs.map((entry) => {
              const player = entry.playerId
                ? gameState?.players.find((p) => p.id === entry.playerId)
                : undefined;
              const playerColor = player ? PLAYER_COLOR_HEX[player.color].fill : undefined;
              const resourceEntries = entry.resources
                ? RESOURCES.filter((r) => (entry.resources?.[r] ?? 0) > 0)
                : [];

              return (
                <div
                  key={entry.id}
                  className="text-xs leading-snug text-slate-300 rounded-lg bg-slate-800/45 px-2 py-1.5 border border-slate-800/70"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {player && (
                      <span
                        className="font-extrabold inline-flex items-center gap-1"
                        style={{ color: player.color === 'white' ? '#f8fafc' : playerColor }}
                      >
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: playerColor }}
                        />
                        {player.name}
                      </span>
                    )}

                    <span className="text-slate-200">{entry.message}</span>

                    {entry.dice && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.2 text-[10px] font-black text-amber-200">
                        🎲 {entry.dice[0]} + {entry.dice[1]} = {entry.dice[0] + entry.dice[1]}
                      </span>
                    )}

                    {resourceEntries.map((res) => (
                      <span
                        key={res}
                        className="inline-flex items-center gap-0.5 rounded bg-slate-900/90 border border-slate-700 px-1 py-0.2 text-[11px] font-extrabold text-white"
                      >
                        <ResourceIcon type={res} size={13} />
                        <span>{entry.resources?.[res]}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })
          )}
          <div ref={logEndRef} />
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto catan-scroll p-2.5 space-y-1.5">
            {chatMessages.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-6">
                No messages yet. Say hello!
              </div>
            ) : (
              chatMessages.map((msg) => {
                const colorHex = msg.color ? PLAYER_COLOR_HEX[msg.color].fill : '#cbd5e1';
                return (
                  <div
                    key={msg.id}
                    className="text-xs leading-snug rounded-lg bg-slate-800/45 px-2 py-1.5 border border-slate-800/70"
                  >
                    <span
                      className="font-extrabold mr-1.5"
                      style={{ color: msg.color === 'white' ? '#f8fafc' : colorHex }}
                    >
                      {msg.playerName}:
                    </span>
                    <span className="text-slate-200 break-words">{msg.text}</span>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick-chat + Input */}
          <div className="p-2 border-t border-slate-800 bg-slate-950/60 space-y-1.5 shrink-0">
            <div className="flex items-center gap-1">
              {QUICK_CHATS.map((qc) => (
                <button
                  key={qc}
                  type="button"
                  onClick={() => sendChat(qc)}
                  className="flex-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 py-1 text-xs font-extrabold text-slate-200 transition cursor-pointer"
                >
                  {qc}
                </button>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                maxLength={200}
                className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                aria-label="Send chat message"
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
