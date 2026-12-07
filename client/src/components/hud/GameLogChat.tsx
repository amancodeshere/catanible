import React, { useEffect, useRef, useState } from 'react';
import { PLAYER_COLOR_HEX, RESOURCE_META, RESOURCES, TERRAIN_TO_RESOURCE, type ClientGameState } from '@catanible/shared';
import { MessageSquare, ScrollText, Send } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { DiceFace, ResourceIcon } from '../icons/ResourceIcons';
import { ActiveTradesStrip } from './ActiveTradesStrip';

export function GameLogChat({ sidebarOpen, openTrades }: {
  sidebarOpen: boolean;
  openTrades: ClientGameState['activeTrades'];
}) {
  const gameState = useGameStore((s) => s.gameState);
  const myPlayerId = useGameStore((s) => s.myPlayerId);
  const chatMessages = useGameStore((s) => s.chatMessages);
  const sendChat = useGameStore((s) => s.sendChat);

  const [chatInput, setChatInput] = useState('');
  const [hiddenThroughTradeId, setHiddenThroughTradeId] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);
  const logs = gameState?.logs ?? [];
  const lastLog = logs[logs.length - 1]?.id;
  const lastChat = chatMessages[chatMessages.length - 1]?.id;
  const latestTradeId = openTrades.at(-1)?.id ?? null;
  const showingOffers = latestTradeId !== null && latestTradeId !== hiddenThroughTradeId;

  useEffect(() => {
    const feed = logRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [lastLog, sidebarOpen, showingOffers]);

  useEffect(() => {
    const feed = chatRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [lastChat, sidebarOpen]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    sendChat(trimmed);
    setChatInput('');
  };

  return (
    <div className="game-feeds">
      <section className="game-feed" aria-label="Activity">
        <div className="game-feed-header">
          <h2><ScrollText size={15} aria-hidden="true" /> Activity</h2>
          {latestTradeId && (
            <button type="button" aria-pressed={showingOffers}
              onClick={() => setHiddenThroughTradeId(showingOffers ? latestTradeId : null)}>
              Offers ({openTrades.length})
            </button>
          )}
        </div>
        {showingOffers && <ActiveTradesStrip openTrades={openTrades} />}
        <div ref={logRef} hidden={showingOffers} className="game-feed-scroll catan-scroll" tabIndex={0} aria-label="Activity history">
          {logs.length === 0 ? (
            <div className="game-feed-empty">
              No activity yet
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

              const blockedResource = entry.blockedTerrain ? TERRAIN_TO_RESOURCE[entry.blockedTerrain] : null;
              return (
                <div key={entry.id} className="game-event" data-roll={Boolean(entry.dice)}>
                  {entry.dice ? (
                    <div className="game-event-line">
                      <DiceFace value={entry.dice[0]} size={19} />
                      <DiceFace value={entry.dice[1]} size={19} />
                      <strong>{player?.id === myPlayerId ? 'You rolled' : `${player?.name ?? 'Player'} rolled`} {entry.dice[0] + entry.dice[1]}</strong>
                    </div>
                  ) : (
                    <div className="game-event-line">
                      {player && <span className="game-turn-color" style={{ background: playerColor }} />}
                      <span>{entry.message}</span>
                      {resourceEntries.map((res) => (
                        <span className="game-event-resource" key={res}><ResourceIcon type={res} size={17} />{entry.resources?.[res]}</span>
                      ))}
                    </div>
                  )}
                  {Object.entries(entry.production ?? {}).map(([id, resources]) => (
                    <div key={id} className="game-production">
                      <span>{id === myPlayerId ? 'You gained' : gameState?.players.find((p) => p.id === id)?.name ?? 'Player'}</span>
                      {RESOURCES.filter((res) => resources[res] > 0).map((res) => (
                        <span key={res} className="game-event-resource" aria-label={`${resources[res]} ${RESOURCE_META[res].label}`}>
                          <ResourceIcon type={res} size={17} />{resources[res]}
                        </span>
                      ))}
                    </div>
                  ))}
                  {blockedResource && <p className="game-production">Robber blocked {RESOURCE_META[blockedResource].label.toLowerCase()} on one tile</p>}
                  {entry.production && Object.keys(entry.production).length === 0 && <p className="game-production">No resources produced</p>}
                </div>
              );
            })
          )}
        </div>
      </section>
      <section className="game-feed" aria-label="Chat">
        <div className="game-feed-header"><h2><MessageSquare size={15} aria-hidden="true" /> Chat</h2></div>
        <div ref={chatRef} className="game-feed-scroll catan-scroll" tabIndex={0} aria-label="Chat history">
            {chatMessages.length === 0 ? (
              <div className="game-feed-empty">
                No messages yet
              </div>
            ) : (
              chatMessages.map((msg) => {
                const colorHex = msg.color ? PLAYER_COLOR_HEX[msg.color].fill : '#9daba1';
                return (
                  <div
                    key={msg.id}
                    className="game-event"
                  >
                    <span
                      className="font-extrabold mr-1.5"
                    >
                      <span className="game-turn-color mr-1" style={{ background: colorHex }} />{msg.playerName}
                    </span>
                    <span className="break-words">{msg.text}</span>
                  </div>
                );
              })
            )}
        </div>
        <div className="game-chat-form">
            <form onSubmit={handleSend} className="flex items-center gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type a message..."
                aria-label="Chat message"
                maxLength={200}
                className="game-chat-input"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                aria-label="Send chat message"
                className="game-chat-send"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
        </div>
      </section>
    </div>
  );
}
