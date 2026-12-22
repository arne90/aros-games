import { useState, type MouseEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Crown, Hammer } from 'lucide-react';
import type { Side, Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { PolicyCard } from './PolicyBoard';

type Departure = { side: Side; bury: boolean; left: number; top: number; x: number; y: number; id: number; handKey: string; index: number };

export function HandPanel({ snapshot, onDiscard, onEnact, onVeto, busy }: {
  snapshot: Snapshot;
  onDiscard: (idx: number) => void;
  onEnact: (idx: number) => void;
  onVeto: () => void;
  busy: boolean;
}) {
  const g = snapshot.game!;
  const hand = snapshot.you.hand ?? [];
  const t = themeOrDefault(snapshot.theme);
  const isDiscard = g.phase === 'legislate_president';
  const isEnact = g.phase === 'legislate_chancellor';
  const handKey = `${g.startedAt ?? ''}-${hand.join(',')}`;
  const reduced = useReducedMotion();
  const [leaving, setLeaving] = useState<Departure | null>(null);

  function select(side: Side, i: number, event: MouseEvent<HTMLButtonElement>) {
    if (!reduced) {
      const card = event.currentTarget.getBoundingClientRect();
      const slot = isEnact ? document.querySelector(`[data-policy-slot="${side}"]`)?.getBoundingClientRect() : undefined;
      setLeaving({
        side, bury: isDiscard, left: card.left, top: card.top,
        x: slot ? slot.left + (slot.width - card.width) / 2 - card.left : isDiscard ? -36 : 0,
        y: slot ? slot.top + (slot.height - card.height) / 2 - card.top : isDiscard ? 26 : -96,
        id: performance.now(), handKey, index: i,
      });
    }
    if (isDiscard) onDiscard(i);
    else if (isEnact) onEnact(i);
  }

  return (
    <>
      {hand.length > 0 && (
        <div role="group" aria-label="Your hand" className={`${t.panel} border rounded-xl p-2`}>
          <div className={`text-xs font-semibold ${t.text} mb-1.5 flex items-center gap-2`}>
            {isDiscard ? <Crown className="w-4 h-4 text-amber-300" /> : <Hammer className="w-4 h-4 text-sky-300" />}
            {isDiscard ? 'Pick one to BURY' : 'Pick one to ENACT'}
          </div>
          <div key={handKey} className="relative flex gap-2 sm:gap-3 justify-center">
            {hand.map((side, i) => (
              <motion.div
                key={i}
                initial={reduced ? { opacity: 0.65 } : { x: -18 - i * 36, y: 12, rotate: -10, scale: 0.87, opacity: 0.25 }}
                animate={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                transition={{ duration: reduced ? 0.14 : 0.27, delay: reduced ? 0 : i * 0.065, ease: 'easeOut' }}
              >
                <span className={leaving?.handKey === handKey && leaving.index === i ? 'block opacity-0' : 'block'}>
                  <PolicyCard side={side} size="lg" onClick={busy || !(isDiscard || isEnact) ? undefined : (e) => select(side, i, e)} />
                </span>
              </motion.div>
            ))}
          </div>
          {g.vetoUnlocked && isEnact && !g.vetoRequested && (
            <button
              onClick={onVeto}
              disabled={busy}
              className={`mt-2 w-full border ${t.panelBorder} rounded-lg px-3 py-2 text-sm font-semibold ${t.text} hover:bg-white/5 disabled:opacity-40`}
            >
              Propose veto — scrap the whole hand
            </button>
          )}
        </div>
      )}
      {leaving && !reduced && (
        <motion.div
          key={leaving.id}
          aria-hidden="true"
          className="pointer-events-none fixed z-30"
          style={{ left: leaving.left, top: leaving.top }}
          initial={{ opacity: 1, scale: 1 }}
          animate={{ x: leaving.x, y: leaving.y, scale: leaving.bury ? 0.78 : 0.42, rotate: leaving.bury ? -15 : 0, opacity: [1, 0.95, 0] }}
          transition={{ duration: 0.34, ease: 'easeOut' }}
          onAnimationComplete={() => setLeaving((current) => current?.id === leaving.id ? null : current)}
        >
          <PolicyCard side={leaving.side} size="lg" faceDown={leaving.bury} />
        </motion.div>
      )}
    </>
  );
}
