import type { FormEvent } from 'react';
import { canAfford, type TradeOffer } from '@catanible/shared';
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
  const own = selected.fromPlayerId === game.myPlayerId;
  const incoming = !own && selected.responses[game.myPlayerId] === 'pending';
  const accepted = game.players.filter(({ id }) => selected.responses[id] === 'accepted');
  const waitingCount = Object.values(selected.responses).filter((response) => response === 'pending').length;
  const confirmation = own && accepted.length > 0;
  const canAffordTrade = canAfford(game.myResources, own ? selected.give : selected.want);
  const index = offers.findIndex(({ id }) => id === selected.id);
  const offerLabel = selected.counterOfId ? 'Counteroffer' : 'Trade offer';
  const title = confirmation ? 'Ready to confirm' : incoming ? `${offerLabel} from ${proposer?.name ?? 'a player'}`
    : own ? `Your ${offerLabel.toLowerCase()}` : 'Offer accepted';

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const recipient = new FormData(event.currentTarget).get('partner');
    if (typeof recipient === 'string') confirmTrade(selected.id, recipient);
  }

  return (
    <section id="game-trade-offers" className="game-offer-popup" data-action={incoming || confirmation}
      aria-labelledby="trade-offer-title">
      <header>
        <span className="game-offer-emblem"><ArrowRightLeft size={23} aria-hidden="true" /></span>
        <div className="game-offer-heading">
          <h2 id="trade-offer-title">{title}</h2>
          <p>
            {confirmation ? 'Choose who to trade with' : incoming ? 'Accept, decline, or send a counteroffer'
              : own ? `Waiting for ${waitingCount} ${waitingCount === 1 ? 'player' : 'players'}`
                : `Waiting for ${proposer?.name ?? 'the proposer'} to confirm`}
          </p>
        </div>
        <button type="button" className="game-offer-icon" aria-label="Minimize trade offers" onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="game-offer-exchange">
        <div><strong>You give</strong><ResourceAmounts resources={own ? selected.give : selected.want} size="offer" /></div>
        <div><strong>You receive</strong><ResourceAmounts resources={own ? selected.want : selected.give} size="offer" /></div>
      </div>

      {(incoming || own) && !canAffordTrade && <p className="game-offer-error">Your hand no longer covers this trade.</p>}
      {incoming && (
        <div className="game-offer-actions">
          <button type="button" className="game-primary" disabled={!canAffordTrade}
            onClick={() => respondTrade(selected.id, 'accepted')}><Check size={17} aria-hidden="true" /> Accept</button>
          <button type="button" onClick={() => openCounterOffer(selected)}>Counter</button>
          <button type="button" onClick={() => respondTrade(selected.id, 'declined')}>Decline</button>
        </div>
      )}
      {own && (
        <form key={selected.id} className="game-offer-actions" onSubmit={confirm}>
          {confirmation && (
            <>
              <select aria-label="Accepted trade partner" name="partner">
                {accepted.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
              <button type="submit" className="game-primary" disabled={!canAffordTrade}>Confirm</button>
            </>
          )}
          <button type="button" onClick={() => cancelTrade(selected.id)}>Cancel offer</button>
        </form>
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
