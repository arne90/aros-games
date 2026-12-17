import { useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import { CACHE_GLOW, CACHE_TIER_COLOR, CACHE_TIER_IDS, PITY_THRESHOLD, RARITIES, RARITY_STYLE, cacheWeights, type CacheDrop, type CacheTier } from '@/lib/cosmetics';
import type { Equip, WalletData } from '@/lib/types';
import CacheOpening, { CacheDialog, CacheObject } from './CacheOpening';
import '@/caches.css';

export interface CacheActions {
  onBuyCache: (tier: CacheTier) => Promise<void>;
  onOpenCache: (tier: CacheTier) => Promise<CacheDrop>;
  onEquipChange: (equip: Equip) => Promise<void>;
}

// Display the exact ratio on a guaranteed roll, alongside a readable percentage.
function formatOdds(weight: number, total: number) {
  const percent = weight * 100 / total;
  return Number.isInteger(percent) ? `${percent}%` : `${weight}/${total} (≈${percent.toFixed(2)}%)`;
}

interface Props extends CacheActions {
  wallet: WalletData;
  equip: Equip;
  onClose?: () => void;
  initialTier?: CacheTier;
}

export default function BlackMarket({ wallet, equip, onBuyCache, onOpenCache, onEquipChange, onClose, initialTier }: Props) {
  const { caches, bytes, pity, cacheTiers, btc } = wallet;
  const [opening, setOpening] = useState<{ tier: CacheTier; sequence: number } | null>(
    () => initialTier && caches[initialTier] > 0 ? { tier: initialTier, sequence: 0 } : null,
  );
  const [buying, setBuying] = useState<CacheTier | null>(null);
  const buyLock = useRef(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  async function buy(tier: CacheTier) {
    if (buyLock.current) return;
    buyLock.current = true;
    setBuying(tier);
    setMessage(null);
    try {
      await onBuyCache(tier);
      setMessage({ text: `Added one ${cacheTiers[tier].name} to inventory.` });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Could not buy this cache.', error: true });
    } finally {
      buyLock.current = false;
      setBuying(null);
    }
  }

  const content = (
    <div className="cache-market">
      <header className="cache-market-header">
        <div>
          <p className="cache-kicker">// SECURE CHANNEL 02</p>
          <h2>Black Market</h2>
          <p>Buy caches with game-earned BTC. Duplicate gear becomes crafting Bytes.</p>
        </div>
        {onClose && <button className="cache-icon-button" aria-label="Close Black Market" onClick={onClose} disabled={buying !== null}><X size={20} /></button>}
      </header>
      <div className="cache-ledger">
        <span>{btc.toLocaleString()} <b>BTC</b></span>
        <span>{bytes.toLocaleString()} <b>Bytes</b></span>
      </div>
      <div className="cache-pity">
        <strong>Epic or better guaranteed in {PITY_THRESHOLD - pity}</strong>
        <span>{pity}/{PITY_THRESHOLD} opens without an Epic or Legendary. Only Encrypted or higher counts: those opens advance the counter, and an Epic or Legendary from them resets it.</span>
      </div>
      {message && <p className={message.error ? 'cache-error' : 'cache-notice'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      <div className="cache-tier-grid">
        {CACHE_TIER_IDS.map((tier) => {
          const { name, price, odds } = cacheTiers[tier];
          const effective = cacheWeights(tier, pity, odds);
          const total = RARITIES.reduce((sum, rarity) => sum + effective[rarity], 0);
          return (
            <article key={tier} className="cache-tier" style={{ '--cache-tier': CACHE_TIER_COLOR[tier] } as CSSProperties}>
              <div className="cache-tier-head">
                <CacheObject tier={tier} />
                <div><h3>{name}</h3><span>{caches[tier]} unopened</span></div>
              </div>
              <div className="cache-tier-actions">
                <button className="cache-button" aria-label={`Buy ${name} for ${price} BTC`} disabled={buying !== null || btc < price} onClick={() => void buy(tier)}>{buying === tier ? 'Buying…' : `Buy · ${price} BTC`}</button>
                <button className="cache-button cache-button-primary" aria-label={`Decrypt ${name}`} disabled={buying !== null || !caches[tier]} onClick={() => setOpening({ tier, sequence: 0 })}>Decrypt</button>
              </div>
              <details>
                <summary>Drop rates</summary>
                {total !== 100 && <p className="cache-odds-note">Guarantee active. Next open shown first; base rate in parentheses.</p>}
                <dl className="cache-odds">
                  {RARITIES.map((rarity) => (
                    <div key={rarity}>
                      <dt style={{ color: CACHE_GLOW[rarity] }}>{RARITY_STYLE[rarity].label}</dt>
                      <dd>{formatOdds(effective[rarity], total)}{total !== 100 && ` (${odds[rarity]}% base)`}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </article>
          );
        })}
      </div>
    </div>
  );

  const nextTier = opening && (caches[opening.tier] > 0 ? opening.tier : CACHE_TIER_IDS.find((tier) => caches[tier] > 0));
  const reveal = opening && (
    <CacheOpening key={opening.sequence} tier={opening.tier} name={cacheTiers[opening.tier].name} equip={equip}
      onOpen={() => onOpenCache(opening.tier)} onEquip={onEquipChange} onClose={() => setOpening(null)}
      onAnother={nextTier ? () => setOpening({ tier: nextTier, sequence: opening.sequence + 1 }) : undefined} />
  );
  return <>
    {onClose ? <CacheDialog label="Black Market" onCancel={() => { if (!buying) onClose(); }} className="cache-dialog-market">{content}</CacheDialog> : content}
    {reveal}
  </>;
}
