import { CacheOpenResult, Session, Snapshot, SnapshotUnchanged, WalletData } from './types';
import { GAME_API_URL, isGameApiConfigured } from './gameApi';
import { CACHE_TIER_IDS, CACHE_TIERS } from '@catalog';
import { getFirebaseAuth } from '@aros-games/firebase';
import { readFirebaseConfig } from './firebaseConfig';
import { readLegacyGuestWallet } from './session';

export const CLIENT_VERSION = 2;

export class GameApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function requireGameApi(): string {
  if (!isGameApiConfigured || !GAME_API_URL) {
    throw new Error(
      'Game server is not configured. Set VITE_GAME_API_URL or use the baked Cloud Function URL.',
    );
  }
  return GAME_API_URL;
}

async function post(body: Record<string, unknown>, expectedAccount?: string | null, signal?: AbortSignal): Promise<Response> {
  const url = requireGameApi();
  const config = readFirebaseConfig();
  const auth = config && getFirebaseAuth(config);
  await auth?.authStateReady();
  const user = auth && auth.currentUser;
  if (expectedAccount !== undefined && expectedAccount !== (user && !user.isAnonymous ? user.uid : null)) {
    throw new Error('Your account changed. Try again.');
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (user && !user.isAnonymous && 'walletId' in body) body.guestWalletId = readLegacyGuestWallet();
  try {
    if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;
    return await fetch(url, { method: 'POST', headers, body: JSON.stringify({ ...body, clientVersion: CLIENT_VERSION }), signal });
  } catch {
    throw new Error('Could not reach the game server. Check your connection.');
  }
}

type WalletAction = 'wallet' | 'buy' | 'equip' | 'buy_cache' | 'craft' | 'profile' | 'grant' | 'redeem_invite' | 'gift' | 'ack_notices';

export function callWallet(walletId: string, action: WalletAction, extra?: Record<string, unknown>, expectedAccount?: string | null): Promise<WalletData>;
export function callWallet(walletId: string, action: 'open_cache', extra: { tier: string }, expectedAccount?: string | null): Promise<CacheOpenResult>;
export async function callWallet(
  walletId: string,
  action: WalletAction | 'open_cache',
  extra: Record<string, unknown> = {},
  expectedAccount?: string | null,
): Promise<WalletData | CacheOpenResult> {
  const res = await post({ ...extra, action, walletId }, expectedAccount);
  let body: Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server sent an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    throw new GameApiError(String(body.error ?? `Request failed (${res.status})`), res.status);
  }
  const wallet = (action === 'open_cache' ? body?.wallet : body) as Partial<WalletData> | undefined;
  if (typeof wallet?.btc !== 'number' || !Array.isArray(wallet.owned) || typeof wallet.equipped !== 'object' || wallet.equipped === null) {
    throw new Error('The server sent an unexpected wallet response.');
  }
  // An older server (e.g. hosting deployed before the function) omits the cache fields; default them so the UI doesn't crash.
  wallet.caches = { ...Object.fromEntries(CACHE_TIER_IDS.map((t) => [t, 0])), ...(wallet.caches ?? {}) } as WalletData['caches'];
  wallet.bytes = typeof wallet.bytes === 'number' ? wallet.bytes : 0;
  wallet.pity = typeof wallet.pity === 'number' ? wallet.pity : 0;
  wallet.history = Array.isArray(wallet.history) ? wallet.history : [];
  wallet.cacheTiers = wallet.cacheTiers ?? CACHE_TIERS;
  if (action === 'open_cache') {
    if (!body.drop || typeof body.drop !== 'object' || typeof (body.drop as CacheOpenResult['drop']).itemId !== 'string') {
      throw new Error('The server sent an unexpected cache drop.');
    }
    return body as unknown as CacheOpenResult;
  }
  return wallet as WalletData;
}

export async function callGame(
  session: Session | null,
  action: string,
  extra: Record<string, unknown> = {},
): Promise<Snapshot & Record<string, unknown>> {
  const res = await post(session ? { ...extra, action, code: session.code, token: session.token } : { ...extra, action });
  let body: Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server sent an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    throw new GameApiError(String(body.error ?? `Request failed (${res.status})`), res.status);
  }
  // Snapshot responses include code/status/players; ok-only actions (start, leave, …) do not.
  if ('players' in body || 'status' in body) {
    if (typeof body.code !== 'string' || typeof body.status !== 'string' || !Array.isArray(body.players)) {
      throw new Error('The server sent an unexpected response shape.');
    }
  }
  return body as unknown as Snapshot & Record<string, unknown>;
}

/** Polls the room. Pass the last known `rev` to get `{ unchanged: true, rev }` when nothing changed. */
export async function fetchSnapshot(
  session: Session,
  rev?: string,
  signal?: AbortSignal,
): Promise<(Snapshot & Record<string, unknown>) | SnapshotUnchanged> {
  const res = await post({ action: 'snapshot', code: session.code, token: session.token, ...(rev ? { rev } : {}) }, undefined, signal);
  let body: Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server sent an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    throw new GameApiError(String(body.error ?? `Request failed (${res.status})`), res.status);
  }
  if (body.unchanged === true) {
    if (typeof body.rev !== 'string') throw new Error('The server sent an unexpected response shape.');
    return { unchanged: true, rev: body.rev };
  }
  if (typeof body.code !== 'string' || typeof body.status !== 'string' || !Array.isArray(body.players)) {
    throw new Error('The server sent an unexpected response shape.');
  }
  return body as unknown as Snapshot & Record<string, unknown>;
}

export async function callGameNoSession(
  action: string,
  extra: Record<string, unknown>,
  expectedAccount?: string | null,
): Promise<{ token: string; playerId: string; code: string; theme?: string }> {
  const res = await post({ ...extra, action }, expectedAccount);
  let body: Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server sent an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    throw new GameApiError(String(body.error ?? `Request failed (${res.status})`), res.status);
  }
  if (typeof body.token !== 'string' || typeof body.playerId !== 'string' || typeof body.code !== 'string') {
    throw new Error('The server sent an unexpected response shape.');
  }
  return body as unknown as { token: string; playerId: string; code: string; theme?: string };
}
