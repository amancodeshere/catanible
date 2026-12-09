import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ArrowDown, ArrowRightLeft, ArrowUp, Landmark, Users, X } from 'lucide-react';
import {
  EMPTY_RESOURCES, PLAYER_COLOR_HEX, RESOURCE_META, RESOURCES, canAfford, canCounterTrade,
  type ResourceMap, type ResourceType,
} from '@catanible/shared';
import { useGameStore } from '../../store/gameStore';
import { ResourceCard, ResourceIcon } from '../icons/ResourceIcons';

interface TradeModalProps {
  handRef: RefObject<HTMLDivElement | null>;
  handPick: { resource: ResourceType } | null;
  bankStart: { receive?: ResourceType } | null;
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

export function TradeModal({ handRef, handPick, bankStart, onHandPickConsumed }: TradeModalProps) {
  const gameState = useGameStore((s) => s.gameState);
  const counter = useGameStore((s) => s.counterOfferTarget);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const bankTrade = useGameStore((s) => s.bankTrade);
  const createTradeOffer = useGameStore((s) => s.createTradeOffer);

  const [mode, setMode] = useState<'players' | 'bank'>(bankStart ? 'bank' : 'players');
  const [give, setGive] = useState<ResourceMap>(() => {
    const initial = EMPTY_RESOURCES();
    if (counter && gameState) {
      for (const resource of RESOURCES) initial[resource] = Math.min(counter.want[resource], gameState.myResources[resource]);
    }
    return initial;
  });
  const [want, setWant] = useState<ResourceMap>(() => {
    if (counter) return { ...counter.give };
    const initial = EMPTY_RESOURCES();
    if (bankStart?.receive) initial[bankStart.receive] = 1;
    return initial;
  });
  const [targets, setTargets] = useState<string[] | null>(() => counter ? [counter.fromPlayerId] : null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const overlay = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const hand = handRef.current;
    const dock = hand?.offsetParent;
    const layer = overlay.current;
    if (!hand || !(dock instanceof HTMLElement) || !layer) return;

    const alignWithHand = () => layer.style.setProperty('--trade-hand-offset', `${hand.offsetTop}px`);
    alignWithHand();
    const observer = new ResizeObserver(alignWithHand);
    observer.observe(dock);
    observer.observe(hand);
    return () => observer.disconnect();
  }, [handRef]);

  useEffect(() => {
    const trigger = document.activeElement;
    heading.current?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement && trigger.getClientRects().length) trigger.focus({ preventScroll: true });
    };
  }, []);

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
    ? Boolean(currentCounter && gameState.myPlayerId && canCounterTrade(gameState, currentCounter, gameState.myPlayerId))
    : legalActions.canTrade;

  function resourceUnavailable(resource: ResourceType) {
    return isBank ? bank[resource] < 1 : !availableTradeResources.includes(resource);
  }

  const missing = wantTypes.some(resourceUnavailable);
  const bankRateChanged = isBank && giveTypes.some((resource) => give[resource] !== legalActions.tradeRatios[resource]);
  const canSubmit = Boolean(canTrade) && !missing && canAfford(myResources, give) &&
    giveTypes.length > 0 && wantTypes.length > 0 &&
    (isBank ? !bankRateChanged && giveTypes.length === 1 && wantTypes.length === 1 && giveTypes[0] !== wantTypes[0] : chosen.length > 0);
  const feedback = error || (missing ? 'A requested resource is no longer available.' :
    !canAfford(myResources, give) ? 'Your hand changed. Remove the cards you can no longer offer.' :
    bankRateChanged ? 'Your trade rate changed. Select the cards to give again.' :
    !canTrade ? 'This trade is no longer available.' : '');

  function switchMode(next: typeof mode) {
    if (next === mode) return;
    setMode(next);
    const compatibleGive = EMPTY_RESOURCES();
    if (next === 'bank' && giveTypes.length === 1) {
      const resource = giveTypes[0];
      const rate = legalActions.tradeRatios[resource];
      if (myResources[resource] >= rate) compatibleGive[resource] = rate;
    }
    setGive(compatibleGive);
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
    <div ref={overlay} className="game-trade-overlay">
      <div className="game-trade-panel" data-bank={isBank} role="dialog" aria-labelledby="trade-heading" aria-busy={sending}>
        <header className="game-trade-header">
          <h2 id="trade-heading" ref={heading} tabIndex={-1}>
            <ArrowRightLeft size={22} aria-hidden="true" />{counter ? 'Counteroffer' : isBank ? 'Bank trade' : 'Trade cards'}
          </h2>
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

          <div className="game-trade-pickers" data-bank={isBank}>
            {isBank && (
              <section>
                <h3 className="game-trade-step">Give to the bank</h3>
                <div className="game-trade-palette" role="group" aria-label="Give to the bank">
                  {RESOURCES.map((resource) => {
                    const rate = legalActions.tradeRatios[resource];
                    const label = RESOURCE_META[resource].label;
                    const enough = myResources[resource] >= rate;
                    const selected = give[resource] === rate;
                    const hint = want[resource] ? 'Requested' : enough ? `${rate}:1${rate < 4 ? ' port' : ''}` : `Have ${myResources[resource]} of ${rate}`;
                    return (
                      <div key={resource}>
                        <ResourceCard type={resource} size="md" count={rate} selected={selected}
                          disabled={!canTrade || !enough || want[resource] > 0}
                          buttonLabel={`Give ${rate} ${label}`}
                          onClick={() => selected ? removeResource('give', resource) : addGive(resource)} />
                        <small>{hint}</small>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
            <section>
              <h3 className="game-trade-step">{isBank ? 'Receive from the bank' : 'Request from players'}</h3>
              <div className="game-trade-palette" role="group" aria-label={isBank ? 'Receive from the bank' : 'Request a resource'}>
                {RESOURCES.map((resource) => {
                  const unavailable = resourceUnavailable(resource);
                  const offered = give[resource] > 0;
                  const label = RESOURCE_META[resource].label;
                  const hint = offered ? 'In your offer'
                    : unavailable ? (isBank ? 'Out of stock' : 'None with others') : isBank && !gameState.settings.hideBankCards ? `${bank[resource]} in bank` : undefined;
                  return (
                    <div key={resource} title={hint}>
                      <ResourceCard type={resource} size="md" count={want[resource] || undefined}
                        selected={isBank && want[resource] > 0}
                        disabled={!canTrade || sending || unavailable || offered || want[resource] >= 12}
                        buttonLabel={`Request ${label}${hint ? `, ${hint}` : ''}`}
                        onClick={() => isBank && want[resource] > 0 ? removeResource('receive', resource) : addRequest(resource)} />
                      {hint && <small>{hint}</small>}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {isBank ? (
            <p className="game-trade-summary" aria-live="polite">
              {giveTypes.length && wantTypes.length
                ? `Give ${give[giveTypes[0]]} ${RESOURCE_META[giveTypes[0]].label} to receive 1 ${RESOURCE_META[wantTypes[0]].label}.`
                : giveTypes.length ? 'Choose one resource to receive.' : 'Choose a set of cards to give.'}
            </p>
          ) : (
            <>
              <SelectedCards cards={want} side="receive" onRemove={(resource) => removeResource('receive', resource)} />
              <SelectedCards cards={give} side="give" onRemove={(resource) => removeResource('give', resource)} />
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
            </>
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
