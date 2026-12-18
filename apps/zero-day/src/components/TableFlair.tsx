import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BellRing, EyeOff, ScrollText } from 'lucide-react';
import { playSfx } from '@/lib/sfx';
import { themeOrDefault } from '@/lib/themes';
import type { GameView, NarrationEntry, Snapshot } from '@/lib/types';

const LOCKOUT_RULES = "Don't speak, react or give hints, including at a live table. Your role stays secret. Watch until the game ends.";

const NARRATOR_PREFIX = 'Narrator: ';

/** Returns the narrator text when this log line is a storyteller line, else null. */
export function narratorLine(line: string, narration: GameView['narration']): string | null {
  const recent = narration?.find(({ text }) => line === `${NARRATOR_PREFIX}${text}`)?.text;
  if (recent) return recent;
  // Older narration scrolls out of state.narration but stays in the log. Log lines are
  // server-written and player names never start a line, so the prefix alone is safe.
  return line.startsWith(NARRATOR_PREFIX) ? line.slice(NARRATOR_PREFIX.length) : null;
}

/** Game over pulls its narration from trusted, structured events. */
export function finalNarratorLines(g: GameView, count = 2): string[] {
  return (g.narration ?? []).slice(-count).map((n) => n.text);
}

export function isLockedOut(snapshot: Snapshot): boolean {
  const g = snapshot.game;
  return !!g && g.phase !== 'game_over' && (snapshot.you.alive === false || !g.aliveIds.includes(snapshot.you.id));
}

/* ---------- Locked-out rules ---------- */

function ackKey(snapshot: Snapshot): string {
  return `zd-lockout-ack:${snapshot.code}:${snapshot.game?.startedAt ?? ''}:${snapshot.you.id}`;
}

export function LockoutBanner() {
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm text-red-100">
      <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
      <p><strong className="font-bold">You&apos;ve been locked out.</strong> {LOCKOUT_RULES}</p>
    </div>
  );
}

/** Shown once per player and game, until acknowledged. */
export function LockoutModal({ snapshot }: { snapshot: Snapshot }) {
  const key = ackKey(snapshot);
  const [ackedKey, setAckedKey] = useState<string | null>(() => {
    try { return localStorage.getItem(key) === '1' ? key : null; } catch { return null; }
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const t = themeOrDefault(snapshot.theme);
  const open = ackedKey !== key;
  useEffect(() => {
    // A different game or player: re-read the stored acknowledgement.
    try { if (localStorage.getItem(key) === '1') setAckedKey(key); } catch { /* storage unavailable */ }
  }, [key]);
  useEffect(() => { if (open) buttonRef.current?.focus(); }, [open]);
  if (!open) return null;

  function acknowledge() {
    try { localStorage.setItem(key, '1'); } catch { /* still dismiss for this mount */ }
    setAckedKey(key);
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
      onKeyDown={(e) => {
        if (e.key === 'Tab') { e.preventDefault(); buttonRef.current?.focus(); }
      }}
    >
      <div role="alertdialog" aria-modal="true" aria-labelledby="zd-lockout-title" aria-describedby="zd-lockout-desc"
        className={`${t.panel} w-full max-w-sm rounded-2xl border border-red-500/40 p-6 text-center`}>
        <EyeOff className="mx-auto h-9 w-9 text-red-400" aria-hidden="true" />
        <h3 id="zd-lockout-title" className={`mt-2 text-lg font-bold ${t.text}`}>You&apos;ve been locked out</h3>
        <p id="zd-lockout-desc" className={`mt-2 text-sm leading-relaxed ${t.text}`}>
          {LOCKOUT_RULES}
        </p>
        <button ref={buttonRef} type="button" onClick={acknowledge}
          className="mt-5 w-full rounded-xl bg-red-500 px-4 py-3 font-bold text-white transition-colors hover:bg-red-400">
          I understand
        </button>
      </div>
    </div>
  );
}

/* ---------- Storyteller ---------- */

/** Types the story out character by character. Tap to finish; reduced motion shows it at once. */
export function StoryTypewriter({ text, className = '' }: { text: string; className?: string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? text.length : 0);
  useEffect(() => {
    if (reduced) { setShown(text.length); return; }
    setShown(0);
    const timer = window.setInterval(() => {
      setShown((n) => {
        if (n >= text.length) { window.clearInterval(timer); return n; }
        return n + 1;
      });
    }, 26);
    return () => window.clearInterval(timer);
  }, [text, reduced]);
  const done = shown >= text.length;
  return (
    <div className={className}>
      <p className="sr-only">{text}</p>
      {/* The invisible full text and the typed text share one grid cell, so the card's height is fixed by the final text and the cursor can never push a line. */}
      <div aria-hidden="true" onClick={() => setShown(text.length)} className="grid cursor-default font-mono text-xs leading-relaxed">
        <p className="invisible [grid-area:1/1]">{text}</p>
        <p className="[grid-area:1/1]">
          {text.slice(0, shown)}
          {!done && <span className="ml-px inline-block h-[1em] w-1.5 animate-pulse bg-current align-[-0.15em]" />}
        </p>
      </div>
    </div>
  );
}

/** Show every fresh narrator line, even when Chaos and a milestone happen together. */
export function useNarrationBanner(g: GameView | undefined): NarrationEntry | null {
  const [queue, setQueue] = useState<NarrationEntry[]>([]);
  const seen = useRef<{ game: number | null; id: number } | null>(null);
  const narration = g?.narration;
  const startedAt = g?.startedAt ?? null;
  const finished = g?.phase === 'game_over';
  useEffect(() => {
    if (!narration || finished) return;
    const max = narration[narration.length - 1]?.id ?? 0;
    const previous = seen.current;
    seen.current = { game: startedAt, id: max };
    if (!previous || previous.game !== startedAt) {
      setQueue(narration.filter((n) => Date.now() - n.at < 6500));
      return;
    }
    const fresh = narration.filter((n) => n.id > previous.id);
    if (fresh.length) setQueue((lines) => [...lines, ...fresh].slice(-8));
  }, [narration, startedAt, finished]);
  const line = queue[0];
  useEffect(() => {
    if (!line || finished) return;
    const timer = window.setTimeout(() => setQueue((lines) => lines.slice(1)), 3500);
    return () => window.clearTimeout(timer);
  }, [line, finished]);
  return line ?? null;
}

export function NarratorBanner({ line }: { line: NarrationEntry | null }) {
  const reduced = useReducedMotion();
  return (
    <div role="status" aria-live="polite" className="min-h-14 sm:min-h-12">
      {line ? (
        <motion.div
          key={line.id}
          initial={reduced ? { opacity: 0.4 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          title={line.text}
          className="flex h-full min-h-14 items-center gap-2 rounded-xl py-1.5 sm:min-h-12 border border-violet-400/30 bg-violet-500/10 px-3 text-violet-100"
        >
          <ScrollText className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          <p className="min-w-0 line-clamp-4 sm:line-clamp-2 text-xs italic leading-snug sm:text-sm">
            <span className="mr-1 text-[10px] font-bold not-italic uppercase tracking-[0.18em] text-violet-300">Narrator</span>
            {line.text}
          </p>
        </motion.div>
      ) : (
        <div aria-hidden="true" className="flex h-full items-center gap-2 rounded-xl border border-white/10 px-3 text-xs italic text-slate-400">
          <ScrollText className="h-4 w-4 shrink-0 opacity-50" aria-hidden="true" />
          The narrator is watching...
        </div>
      )}
    </div>
  );
}

/* ---------- Nudges ---------- */

export interface NudgeAlert { key: string; prompt: 'vote' | 'choice'; from: string }

/** Detects fresh nudges aimed at this player: plays the (mute-respecting) sound and returns the toast. */
export function useNudgeAlert(snapshot: Snapshot): NudgeAlert | null {
  const [alert, setAlert] = useState<NudgeAlert | null>(null);
  const seen = useRef(new Set<string>());
  const nudges = snapshot.nudges;
  useEffect(() => {
    const fresh = (nudges ?? []).filter((n) => !seen.current.has(n.id));
    seen.current = new Set((nudges ?? []).map((n) => n.id));
    if (!fresh.length) return;
    const latest = fresh[fresh.length - 1];
    playSfx('nudge');
    setAlert({ key: latest.id, prompt: latest.prompt, from: latest.from });
  }, [nudges]);
  useEffect(() => {
    if (!alert) return;
    const timer = window.setTimeout(() => setAlert(null), 5000);
    return () => window.clearTimeout(timer);
  }, [alert]);
  return alert;
}

export function NudgeToast({ alert }: { alert: NudgeAlert | null }) {
  return (
    <div role="status" aria-live="assertive" className="pointer-events-none fixed inset-x-0 top-4 z-[55] flex justify-center px-4">
      {alert && (
        <div key={alert.key} className="zd-nudge-shake flex items-center gap-3 rounded-2xl border border-amber-400/60 bg-slate-950/95 px-4 py-3 text-amber-100 shadow-2xl">
          <BellRing className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">{alert.from} is waiting for your {alert.prompt === 'vote' ? 'vote' : 'choice'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
