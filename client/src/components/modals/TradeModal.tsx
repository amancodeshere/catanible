import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowRightLeft, ArrowUp, Landmark, Users, X } from 'lucide-react';
import {
  EMPTY_RESOURCES, PLAYER_COLOR_HEX, RESOURCE_META, RESOURCES, canAfford,
  type ResourceMap, type ResourceType,
} from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { ResourceCard, ResourceIcon } from '../icons/ResourceIcons';

interface TradeModalProps {
  handPick: { resource: ResourceType } | null;
  onHandPickConsumed: () => void;
}

function SelectedCards({ cards, side, onRemove }: {
  cards: ResourceMap;
  side: 'give' | 'receive';
  onRemove: (resource: ResourceType) => void;
}) {
  const selected = RESOURCES.filter((resource) => cards[resource] > 0);
  const isGive = side === 'give';
  const label = isGive ? 'You give' : 'You receive';
  const Arrow = isGive ? ArrowUp : ArrowDown;

  return (
    <div className="game-trade-selection" role="group" aria-label={label}>
      <strong><Arrow size={17} aria-hidden="true" />{label}</strong>
      <div className="game-trade-picked">
        {selected.length === 0 && <span>{isGive ? 'Pick cards from your hand below' : 'Pick cards to request above'}</span>}
        {selected.map((resource) => (
          <button key={resource} type="button" title={RESOURCE_META[resource].label}
            aria-label={`Remove ${RESOURCE_META[resource].label} from ${side}`}
            onClick={() => onRemove(resource)}>
            <ResourceIcon type={resource} size={25} />
            <b>{cards[resource]}</b>
            <X size={13} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function TradeModal({ handPick, onHandPickConsumed }: TradeModalProps) {
  const gameState = useGameStore((s) => s.gameState);
  const counter = useGameStore((s) => s.counterOfferTarget);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const bankTrade = useGameStore((s) => s.bankTrade);
  const createTradeOffer = useGameStore((s) => s.createTradeOffer);

  const [mode, setMode] = useState<'players' | 'bank'>('players');
  const [give, setGive] = useState<ResourceMap>(() => {
    const initial = EMPTY_RESOURCES();
    if (counter && gameState) {
      for (const resource of RESOURCES) initial[resource] = Math.min(counter.want[resource], gameState.myResources[resource]);
    }
    return initial;
  });
  const [want, setWant] = useState<ResourceMap>(() => counter ? { ...counter.give } : EMPTY_RESOURCES());
  const [targets, setTargets] = useState<string[] | null>(() => counter ? [counter.fromPlayerId] : null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const addGive = useCallback((resource: ResourceType) => {
    if (!gameState || sending) return;
    const ratio = gameState.legalActions.tradeRatios[resource];
    const name = RESOURCE_META[resource].label.toLowerCase();
    if (want[resource] > 0) {
      setError(`Remove ${name} from your request before offering it.`);
      return;
    }

    const amount = mode === 'bank' ? ratio : give[resource] + 1;
    if (gameState.myResources[resource] < amount) {
      setError(mode === 'bank' ? `This trade needs ${ratio} ${name}.` : `All your ${name} is already in the offer.`);
      return;
    }

    setError('');
    setGive((previous) => ({ ...(mode === 'bank' ? EMPTY_RESOURCES() : previous), [resource]: amount }));
  }, [gameState, mode, want, give, sending]);

  useEffect(() => {
    if (!handPick) return;
    addGive(handPick.resource);
    onHandPickConsumed();
  }, [handPick, addGive, onHandPickConsumed]);

  if (!gameState) return null;

  const { availableTradeResources, myResources, bank, legalActions } = gameState;
  const opponents = gameState.players.filter((player) => player.id !== gameState.myPlayerId && (player.isBot || player.connected));
  const chosen = targets === null ? opponents : opponents.filter((player) => targets.includes(player.id));
  const giveTypes = RESOURCES.filter((resource) => give[resource] > 0);
  const wantTypes = RESOURCES.filter((resource) => want[resource] > 0);
  const isBank = mode === 'bank';
  const currentCounter = counter && gameState.activeTrades.find((trade) => trade.id === counter.id);
  const canTrade = counter
    ? currentCounter?.status === 'open' && currentCounter.responses[gameState.myPlayerId ?? ''] === 'pending'
    : legalActions.canTrade;

  function resourceUnavailable(resource: ResourceType) {
    return isBank ? bank[resource] < 1 : !availableTradeResources.includes(resource);
  }

  const missing = wantTypes.some(resourceUnavailable);
  const canSubmit = Boolean(canTrade) && !missing && canAfford(myResources, give) &&
    giveTypes.length > 0 && wantTypes.length > 0 &&
    (isBank ? giveTypes.length === 1 && wantTypes.length === 1 && giveTypes[0] !== wantTypes[0] : chosen.length > 0);
  const feedback = error || (missing ? 'A requested resource is no longer available.' :
    !canAfford(myResources, give) ? 'Your hand changed. Remove the cards you can no longer offer.' :
    !canTrade ? 'This trade is no longer available.' : '');

  function switchMode(next: typeof mode) {
    if (next === mode) return;
    setMode(next);
    setGive(EMPTY_RESOURCES());
    setWant(EMPTY_RESOURCES());
    setError('');
  }

  function addRequest(resource: ResourceType) {
    setError('');
    setWant((previous) => ({
      ...(isBank ? EMPTY_RESOURCES() : previous),
      [resource]: isBank ? 1 : previous[resource] + 1,
    }));
  }

  function removeResource(side: 'give' | 'receive', resource: ResourceType) {
    setError('');
    const update = side === 'give' ? setGive : setWant;
    update((previous) => ({ ...previous, [resource]: isBank ? 0 : Math.max(0, previous[resource] - 1) }));
  }

  async function submit() {
    if (!canSubmit || sending) return;
    setSending(true);
    setError('');
    try {
      const result = isBank
        ? await bankTrade(giveTypes[0], give[giveTypes[0]], wantTypes[0])
        : await createTradeOffer(give, want, targets === null ? null : chosen.map(({ id }) => id), counter?.id);
      if (result.ok) setActiveModal('none');
      else setError(result.error ?? 'The trade could not be completed.');
    } catch {
      setError('The server did not confirm the trade. Check Activity before retrying.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="game-trade-overlay">
      <div className="game-trade-panel" role="dialog" aria-labelledby="trade-heading" aria-busy={sending}>
        <header className="game-trade-header">
          <h2 id="trade-heading"><ArrowRightLeft size={19} aria-hidden="true" />{counter ? 'Counteroffer' : 'Trade cards'}</h2>
          <button type="button" disabled={sending} onClick={() => setActiveModal('none')} aria-label="Close trade modal">
            <X size={20} />
          </button>
        </header>

        <fieldset className="game-trade-body" disabled={sending}>
          {!counter && (
            <div className="game-trade-tabs" role="group" aria-label="Trade with">
              <button type="button" className="game-trade-tab" disabled={sending} aria-pressed={!isBank} onClick={() => switchMode('players')}>
                <Users size={17} aria-hidden="true" /> Players
              </button>
              <button type="button" className="game-trade-tab" disabled={sending} aria-pressed={isBank} onClick={() => switchMode('bank')}>
                <Landmark size={17} aria-hidden="true" /> Bank and ports
              </button>
            </div>
          )}

          <div className="game-trade-palette" role="group" aria-label="Request a resource">
            {RESOURCES.map((resource) => {
              const unavailable = resourceUnavailable(resource);
              const offered = give[resource] > 0;
              const label = RESOURCE_META[resource].label;
              const hint = offered ? 'In your offer'
                : unavailable ? (isBank ? 'Out of stock' : 'None with others') : isBank && !gameState.settings.hideBankCards ? `${bank[resource]} in bank` : undefined;
              return (
                <div key={resource} title={hint}>
                  <ResourceCard type={resource} size="sm" count={want[resource] || undefined}
                    disabled={!canTrade || sending || unavailable || offered || (isBank ? want[resource] > 0 : want[resource] >= 12)}
                    buttonLabel={`Request ${label}${hint ? `, ${hint}` : ''}`}
                    onClick={() => addRequest(resource)} />
                  {hint && <small>{hint}</small>}
                </div>
              );
            })}
          </div>

          <SelectedCards cards={want} side="receive" onRemove={(resource) => removeResource('receive', resource)} />
          <SelectedCards cards={give} side="give" onRemove={(resource) => removeResource('give', resource)} />
          {isBank ? (
            <p className="game-trade-summary">
              {giveTypes.length ? `${legalActions.tradeRatios[giveTypes[0]]}:1 for ${RESOURCE_META[giveTypes[0]].label.toLowerCase()}`
                : 'Pick a card from your hand to see its bank or port rate.'}
            </p>
          ) : (
            <details className="game-trade-targets">
              <summary>{counter ? `To ${opponents.find((player) => player.id === counter.fromPlayerId)?.name ?? 'original proposer'}`
                : targets === null ? 'Offer to everyone' : `Offer to ${chosen.length} ${chosen.length === 1 ? 'player' : 'players'}`}</summary>
              <div className="game-trade-target-list">
                {opponents.map((player) => (
                  <label key={player.id}>
                    <span style={{ background: PLAYER_COLOR_HEX[player.color].fill }} aria-hidden="true" />
                    {player.name}
                    <input type="checkbox" disabled={Boolean(counter) || sending}
                      checked={targets === null || targets.includes(player.id)}
                      onChange={() => {
                        const selected = chosen.map(({ id }) => id);
                        const next = selected.includes(player.id)
                          ? selected.filter((id) => id !== player.id) : [...selected, player.id];
                        setTargets(next.length === opponents.length ? null : next);
                      }}
                    />
                  </label>
                ))}
              </div>
            </details>
          )}
        </fieldset>

        <footer className="game-trade-footer">
          {feedback && <span className="game-trade-feedback" role="status">{feedback}</span>}
          <button type="button" className="game-primary" disabled={!canSubmit || sending} onClick={submit}>
            {sending ? 'Sending…' : isBank ? 'Make bank trade' : 'Send trade offer'}
          </button>
        </footer>
      </div>
    </div>
  );
}
