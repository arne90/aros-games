import type { Snapshot } from './types';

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

/** Poll faster when this player has something to do; slow down as the table goes quiet. */
export function pollDelay(snap: Snapshot | null, quietPolls: number): number {
  if (!snap) return 1200;
  const g = snap.game;
  const myMove = !!g && snap.status === 'playing' && (
    (g.phase === 'vote' && snap.you.alive && !snap.you.hasVoted) ||
    (g.presidentId === snap.you.id && g.phase !== 'vote' && g.phase !== 'legislate_chancellor') ||
    (g.chancellorId === snap.you.id && (g.phase === 'legislate_chancellor' || g.phase === 'veto_proposed'))
  );
  if (myMove) return 1200;
  // Waiting: 2.5s, backing off to 3s after ~10s with no changes (keeps a new move visible within ~3s).
  return quietPolls >= 4 ? 3000 : 2500;
}
