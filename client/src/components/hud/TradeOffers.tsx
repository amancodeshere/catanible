import { canAfford, canCounterTrade, PLAYER_COLOR_HEX, type TradeOffer } from '@catanible/shared';
import { ArrowLeft, ArrowRight, ArrowRightLeft, Check, X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { ResourceAmounts } from './ResourceAmounts';

export function TradeOffers({ offers, selected, onSelect, onClose }: {
  offers: TradeOffer[];
  selected: TradeOffer | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const game = useGameStore((s) => s.gameState);
  const respondTrade = useGameStore((s) => s.respondTrade);
  const confirmTrade = useGameStore((s) => s.confirmTrade);
  const cancelTrade = useGameStore((s) => s.cancelTrade);
  const openCounterOffer = useGameStore((s) => s.openCounterOffer);

  if (offers.length === 0 || !game?.myPlayerId) return null;
  if (!selected) {
    return <button type="button" className="game-trade-reopen" onClick={() => onSelect(offers[0].id)}>
      <ArrowRightLeft size={20} aria-hidden="true" /> Trades <b>{offers.length}</b>
    </button>;
  }

  const proposer = game.players.find(({ id }) => id === selected.fromPlayerId);
  const proposerName = proposer?.name ?? 'a player';
  const open = selected.status === 'open';
  const own = selected.fromPlayerId === game.myPlayerId;
  const response = selected.responses[game.myPlayerId];
  const incoming = open && !own && response === 'pending';
  const canCounter = canCounterTrade(game, selected, game.myPlayerId);
  const accepted = game.players.filter(({ id }) => selected.responses[id] === 'accepted');
  const waitingCount = Object.values(selected.responses).filter((response) => response === 'pending').length;
  const confirmation = open && own && accepted.length > 0;
  const recipientView = incoming || response === 'accepted';
  const showMySide = own || recipientView;
  const canAffordTrade = canAfford(game.myResources, own ? selected.give : selected.want);
  const index = offers.findIndex(({ id }) => id === selected.id);
  const offerLabel = selected.counterOfId ? 'Counteroffer' : 'Trade offer';
  const title = confirmation ? 'Ready to confirm' : own ? `Your ${offerLabel.toLowerCase()}`
    : `${offerLabel} from ${proposerName}`;
  const autoDeclined = selected.autoDeclinedPlayerIds?.includes(game.myPlayerId);
  const detail = autoDeclined ? 'Automatically declined for you. You’re missing requested cards.'
    : !open ? 'All recipients declined this offer.'
      : confirmation ? 'Click an accepted player to complete the trade.'
        : own ? `Waiting for ${waitingCount} ${waitingCount === 1 ? 'player' : 'players'}`
          : incoming ? 'Accept, decline, or send a counteroffer'
            : response === 'accepted' ? `Waiting for ${proposerName} to confirm`
              : response === 'declined' ? 'You declined this offer.'
                : 'This offer is for other players.';

  return (
    <section id="game-trade-offers" className="game-offer-popup" data-action={incoming || confirmation}
      aria-labelledby="trade-offer-title">
      <header>
        <span className="game-offer-emblem"><ArrowRightLeft size={23} aria-hidden="true" /></span>
        <div className="game-offer-heading">
          <h2 id="trade-offer-title">{title}</h2>
          <p>{detail}</p>
        </div>
        <button type="button" className="game-offer-icon" aria-label="Minimize trade offers" onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="game-offer-exchange">
        <div><strong>{showMySide ? 'You give' : 'Offered'}</strong><ResourceAmounts resources={recipientView ? selected.want : selected.give} size="offer" /></div>
        <div><strong>{showMySide ? 'You receive' : 'Requested'}</strong><ResourceAmounts resources={recipientView ? selected.give : selected.want} size="offer" /></div>
      </div>

      {open && (incoming || own) && !canAffordTrade && <p className="game-offer-error">Your hand no longer covers this trade.</p>}
      {(incoming || canCounter) && (
        <div className="game-offer-actions">
          {incoming && (
            <button type="button" className="game-primary" disabled={!canAffordTrade}
              onClick={() => respondTrade(selected.id, 'accepted')}><Check size={17} aria-hidden="true" /> Accept</button>
          )}
          {canCounter && (
            <button type="button" className={incoming ? undefined : 'game-primary'}
              onClick={() => openCounterOffer(selected)}>Counter</button>
          )}
          {incoming && <button type="button" onClick={() => respondTrade(selected.id, 'declined')}>Decline</button>}
        </div>
      )}
      {confirmation && (
        <div className="game-trade-profiles" role="group" aria-label="Accepted players">
          {accepted.map(({ id, name, avatar, color }) => (
            <button key={id} type="button" className="game-trade-profile" disabled={!canAffordTrade}
              aria-label={`Confirm trade with ${name}`} title={`Confirm trade with ${name}`}
              onClick={() => confirmTrade(selected.id, id)}>
              <span className="game-player-avatar" style={{ borderColor: PLAYER_COLOR_HEX[color].fill }} aria-hidden="true">{avatar}</span>
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}
      {open && own && (
        <div className="game-offer-actions">
          <button type="button" onClick={() => cancelTrade(selected.id)}>Cancel offer</button>
        </div>
      )}
      {offers.length > 1 && (
        <nav className="game-offer-pagination" aria-label="Trade offers">
          <button type="button" className="game-offer-icon" disabled={index === 0} aria-label="Previous offer"
            onClick={() => onSelect(offers[index - 1].id)}><ArrowLeft size={18} aria-hidden="true" /></button>
          <span>Offer {index + 1} of {offers.length}</span>
          <button type="button" className="game-offer-icon" disabled={index === offers.length - 1} aria-label="Next offer"
            onClick={() => onSelect(offers[index + 1].id)}><ArrowRight size={18} aria-hidden="true" /></button>
        </nav>
      )}
    </section>
  );
}
