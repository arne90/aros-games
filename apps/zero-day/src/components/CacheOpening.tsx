import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Box, Cpu, Database, LockKeyhole, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { CACHE_GLOW, CACHE_TIER_COLOR, RARITIES, RARITY_STYLE, getItem, type CacheDrop, type CacheTier } from '@/lib/cosmetics';
import { playCacheReveal, playSfx } from '@/lib/sfx';
import type { Equip } from '@/lib/types';
import { CharacterCard, CharacterTitle } from './CharacterCard';
import '@/caches.css';

const CACHE_DESIGN = {
  leaked: { code: 'LK / 01', Icon: Box },
  encrypted: { code: 'EN / 02', Icon: LockKeyhole },
  blackbox: { code: 'BX / 03', Icon: Database },
  zeroday: { code: 'ZD / 04', Icon: Cpu },
} as const;

export function CacheObject({ tier }: { tier: CacheTier }) {
  const { code, Icon } = CACHE_DESIGN[tier];
  return (
    <span className={`cache-object cache-object--${tier}`} style={{ '--cache-metal': CACHE_TIER_COLOR[tier] } as CSSProperties} aria-hidden="true">
      <span className="cache-object-shell">
        <span className="cache-object-lid"><span>{code}</span><Icon strokeWidth={1.6} /></span>
        <span className="cache-object-base"><i /><i /><i /></span>
      </span>
    </span>
  );
}

export function CacheDialog({ children, label, onCancel, className = '' }: {
  children: ReactNode; label: string; onCancel: () => void; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);
  return (
    <dialog ref={ref} aria-label={label} className={`cache-dialog ${className}`} onCancel={(event) => { event.preventDefault(); onCancel(); }}>
      {children}
    </dialog>
  );
}

const HEX = '6F 03 B2 90 C8 2E DA 4F 11 31 F0 87 C4 BD 2E 71 3D 63 58 2A BC 19 DD 9F 0E C3 5A 02 06 43 2F F1 99 7A FB 7C A8 E1 10 F8 3D F2 70 12'.split(' ');
const BURST = Array.from({ length: 20 }, (_, i) => {
  const angle = i * Math.PI * 2 / 20;
  const distance = 55 + i * 19 % 51;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, rotate: i * 47 };
});

function ByteCredit({ amount, immediate }: { amount: number; immediate: boolean }) {
  const [count, setCount] = useState(immediate ? amount : 0);
  useEffect(() => {
    if (immediate) return;
    const start = performance.now();
    let frame: number;
    const countUp = (now: number) => {
      const p = Math.min(1, (now - start) / 650);
      setCount(Math.floor(amount * (1 - (1 - p) ** 2)));
      if (p < 1) frame = requestAnimationFrame(countUp);
    };
    frame = requestAnimationFrame(countUp);
    return () => cancelAnimationFrame(frame);
  }, [amount, immediate]);
  return <p className="cache-byte-credit"><span className="sr-only">Duplicate converted to {amount} Bytes</span><span aria-hidden="true">Duplicate → +{immediate ? amount : count} Bytes</span></p>;
}

interface Props {
  tier: CacheTier;
  name: string;
  equip: Equip;
  onOpen: () => Promise<CacheDrop>;
  onEquip: (equip: Equip) => Promise<void>;
  onAnother?: () => void;
  onClose: () => void;
}

type Phase = 'sealed' | 'reading' | 'burst' | 'revealed';
const SCAN_START = 550;
const SCAN_STEP = 450;
const CRACK_TIME = 370;

export default function CacheOpening({ tier, name, equip, onOpen, onEquip, onAnother, onClose }: Props) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('sealed');
  const [drop, setDrop] = useState<CacheDrop | null>(null);
  const [scanIndex, setScanIndex] = useState(0);
  const [skip, setSkip] = useState(false);
  const [equipping, setEquipping] = useState(false);
  const [equipped, setEquipped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const working = useRef(false);
  const revealSound = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const glowRank = drop ? RARITIES.indexOf(drop.rarity) : 0;
  const glow = phase === 'reading' ? RARITIES[scanIndex] : drop?.rarity ?? 'common';
  const item = drop && getItem(drop.itemId);
  const preview = item && { ...equip, [item.layer]: item.id };
  const reading = phase === 'reading';
  const revealed = phase === 'revealed' && drop;
  const blocked = reading || phase === 'burst' || equipping;

  function reveal(result: CacheDrop) {
    if (!revealSound.current) {
      revealSound.current = true;
      playCacheReveal(result.rarity, result.duplicate);
    }
    setPhase('revealed');
  }

  useEffect(() => {
    if (!drop || phase !== 'reading') return;
    if (skip || reduced) {
      const timer = window.setTimeout(() => reveal(drop), skip ? 0 : 160);
      return () => clearTimeout(timer);
    }
    const timers = Array.from({ length: glowRank }, (_, i) => window.setTimeout(() => {
      setScanIndex(i + 1);
      playSfx('decryptWhine');
    }, SCAN_START + i * SCAN_STEP));
    timers.push(window.setTimeout(() => { setPhase('burst'); playSfx('cacheCrack'); }, SCAN_START + glowRank * SCAN_STEP));
    return () => timers.forEach(clearTimeout);
  }, [drop, glowRank, phase, reduced, skip]);

  useEffect(() => {
    if (phase !== 'burst' || !drop) return;
    const timer = window.setTimeout(() => reveal(drop), skip || reduced ? 0 : CRACK_TIME);
    return () => clearTimeout(timer);
  }, [drop, phase, reduced, skip]);

  useEffect(() => {
    if (phase !== 'reading' || reduced || skip) return;
    const timer = window.setInterval(() => playSfx('decryptTick'), 190);
    return () => clearInterval(timer);
  }, [phase, reduced, skip]);

  useEffect(() => { if (revealed) resultHeading.current?.focus(); }, [revealed]);

  async function begin() {
    if (working.current) return;
    working.current = true;
    setError(null);
    setScanIndex(0);
    setSkip(false);
    setPhase('reading');
    playSfx('decryptTick');
    try {
      setDrop(await onOpen());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not decrypt this cache.');
      setPhase('sealed');
    } finally {
      working.current = false;
    }
  }

  async function equipReward() {
    if (!preview || working.current) return;
    working.current = true;
    setEquipping(true);
    setError(null);
    try {
      await onEquip(preview);
      setEquipped(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not equip this item.');
    } finally {
      working.current = false;
      setEquipping(false);
    }
  }

  return (
    <CacheDialog label={`Decrypt ${name}`} onCancel={() => { if (!working.current && !blocked) onClose(); }} className="cache-dialog-opening">
      <section className="cache-opening" style={{ '--cache-glow': CACHE_GLOW[glow] } as CSSProperties}>
        <header className="cache-opening-header">
          <div><p className="cache-kicker">// DECRYPTION TERMINAL</p><h2>{name}</h2></div>
          <button className="cache-icon-button" aria-label="Close decryption" onClick={onClose} disabled={blocked}><X size={20} /></button>
        </header>
        {!revealed ? (
          <div className="cache-opening-stage" data-phase={phase} data-rarity={glow}>
            <div className="cache-reticle" aria-hidden="true" />
            <motion.button type="button" className="cache-open-target" aria-label={phase === 'sealed' ? 'Start decryption' : 'Skip to reveal'}
              onClick={() => phase === 'sealed' ? void begin() : setSkip(true)}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -64, scale: 0.88 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={reduced ? { duration: 0.16 } : { type: 'spring', stiffness: 275, damping: 17 }}
              onAnimationComplete={() => { if (!reduced && phase === 'sealed' && !error) playSfx('cacheDrop'); }}>
              <span className="cache-open-object" data-shake={reading ? scanIndex : undefined}><CacheObject tier={tier} /></span>
            </motion.button>
            {phase === 'burst' && !reduced && !skip && (
              <div className="cache-burst" aria-hidden="true">{BURST.map(({ x, y, rotate }, i) => (
                <motion.i key={i} initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x, y, rotate, opacity: 0, scale: 0.3 }}
                  transition={{ duration: 0.49, ease: 'easeOut' }} />
              ))}</div>
            )}
            {phase === 'sealed' ? <p className="cache-scan-label">Tap the cache to start</p> : (
              <div className="cache-scanner">
                {!reduced && <div className="cache-hex" aria-hidden="true"><div>{[...HEX, ...HEX].map((hex, i) => <span key={i}>{hex}</span>)}</div></div>}
                <div className="cache-progress" aria-hidden="true">
                  <motion.span initial={{ scaleX: 0.03 }} animate={{ scaleX: phase === 'burst' ? 1 : !drop ? 0.18 : Math.min(0.94, (scanIndex + 1) / (glowRank + 1)) }} transition={{ duration: reduced ? 0 : 0.46 }} />
                </div>
                <p className="cache-scan-label" role="status">{phase === 'burst' ? 'Seal broken' : skip ? 'Waiting for server…' : 'Decrypting…'}</p>
                {!skip && <button className="cache-skip" onClick={() => setSkip(true)}>Skip to reveal</button>}
              </div>
            )}
          </div>
        ) : (
          <motion.div className="cache-reward" initial={reduced || skip ? { opacity: 0 } : { opacity: 0, rotateY: -92 }}
            animate={{ opacity: 1, rotateY: 0 }} transition={{ duration: reduced || skip ? 0.16 : 0.48, ease: [0.2, 0.75, 0.3, 1] }}>
            <span className="cache-rarity-banner">{RARITY_STYLE[revealed.rarity].label}</span>
            {preview && <div className="cache-reward-preview"><CharacterCard size={206} equip={preview} /><CharacterTitle title={preview.title} /></div>}
            <h3 ref={resultHeading} tabIndex={-1}>{item?.name ?? revealed.itemId}</h3>
            {revealed.duplicate ? <ByteCredit amount={revealed.bytes} immediate={!!reduced || skip} /> : <p className="cache-notice">Added to your wardrobe</p>}
          </motion.div>
        )}
        {error && <p className="cache-error" role="alert">{error}</p>}
        {revealed && <div className="cache-opening-actions">
          {preview && <button className="cache-button cache-button-primary" disabled={equipping || equipped} onClick={() => void equipReward()}>{equipped ? 'Equipped' : equipping ? 'Equipping…' : 'Equip now'}</button>}
          {onAnother && <button className="cache-button" disabled={equipping} onClick={onAnother}>Decrypt another</button>}
          <button className="cache-button" disabled={equipping} onClick={onClose}>Close</button>
        </div>}
      </section>
    </CacheDialog>
  );
}
