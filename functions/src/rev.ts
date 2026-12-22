import { createHash } from 'crypto';

/** JSON with object keys sorted recursively, so equal views always serialize identically. */
export function stableStringify(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

/** Opaque 12-hex cache tag for a per-viewer snapshot (not a security measure). */
export function snapshotRev(view: Record<string, unknown>): string {
  const { rev: _rev, ...rest } = view;
  if (rest.game && typeof rest.game === 'object' && !Array.isArray(rest.game)) {
    // The sample clock is volatile. Absolute deadlines and their effects stay hashed.
    const { serverNow: _serverNow, ...game } = rest.game as Record<string, unknown>;
    rest.game = game;
  }
  return createHash('sha256').update(stableStringify(rest)).digest('hex').slice(0, 12);
}

/** Returns the unchanged marker only when the client's rev exactly matches the current one. */
export function snapshotReply(view: Record<string, unknown>, clientRev: unknown): Record<string, unknown> {
  const rev = view.rev;
  return typeof clientRev === 'string' && clientRev === rev ? { unchanged: true, rev } : view;
}
