import type { Snapshot } from './types';
import { waitingOnYou } from './gameCues';

type Snap = Snapshot & Record<string, unknown>;

/** Structural equality for plain JSON values (snapshots are parsed JSON). */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * Returns `next`, but reuses the previous objects for every top-level field and
 * every player that did not change, so memoized seats and panels skip re-rendering.
 * Returns `prev` itself when nothing changed at all.
 */
export function mergeSnapshot(prev: Snap | null, next: Snap): Snap {
  if (!prev || prev.code !== next.code) return next;
  const prevPlayers = new Map(prev.players.map((p) => [p.id, p]));
  const players = next.players.map((p) => {
    const old = prevPlayers.get(p.id);
    return old && same(old, p) ? old : p;
  });
  const playersSame = players.length === prev.players.length && players.every((p, i) => p === prev.players[i]);
  const merged: Record<string, unknown> = { ...next, players: playersSame ? prev.players : players };
  let changed = !playersSame;
  for (const key of new Set([...Object.keys(prev), ...Object.keys(next)])) {
    if (key === 'players') continue;
    const before = (prev as Record<string, unknown>)[key];
    if (same(before, merged[key])) merged[key] = before;
    else changed = true;
  }
  return changed ? (merged as Snap) : prev;
}

/** Sample on receipt of each full snapshot; unchanged replies have no clock. */
export function clockOffset(snap: Snapshot, now = Date.now()): number {
  return typeof snap.game?.serverNow === 'number' ? snap.game.serverNow - now : 0;
}

/** Idle polling stays slow except when there's something to do or a deadline to hit. */
export function pollDelay(snap: Snapshot | null, quietPolls: number, offset = 0, now = Date.now()): number {
  if (!snap) return 1200;
  const g = snap.game;
  let delay = quietPolls >= 4 ? 3000 : 2500;
  if (snap.status !== 'playing' || !g) return delay;
  if (waitingOnYou(snap)) delay = 1200;
  // Already voted? Get the countdown promptly when the final ballots come in.
  if (g.pace === 'table' && g.phase === 'vote') delay = 900;
  const deadline = g.phase === 'vote_reveal' ? g.voteRevealAt : g.phase === 'debate' ? g.phaseEndsAt : undefined;
  if (deadline === undefined) return delay;
  const remaining = deadline - (now + offset);
  // Aim for the reveal deadline without going silent for a long countdown.
  const deadlineDelay = remaining > 0 ? Math.min(remaining + 100, 3500) : 350;
  return g.phase === 'vote_reveal' ? deadlineDelay : Math.min(delay, deadlineDelay);
}
