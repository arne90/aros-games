import { CacheOpenResult, Session, Snapshot, WalletData } from './types';
import { GAME_API_URL, isGameApiConfigured } from './gameApi';
import { CACHE_TIER_IDS, CACHE_TIERS } from '@catalog';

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

type WalletAction = 'wallet' | 'buy' | 'equip' | 'buy_cache' | 'craft';

export function callWallet(walletId: string, action: WalletAction, extra?: Record<string, unknown>): Promise<WalletData>;
export function callWallet(walletId: string, action: 'open_cache', extra: { tier: string }): Promise<CacheOpenResult>;
export async function callWallet(
  walletId: string,
  action: WalletAction | 'open_cache',
  extra: Record<string, unknown> = {},
): Promise<WalletData | CacheOpenResult> {
  const url = requireGameApi();
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, walletId, ...extra }),
    });
  } catch {
    throw new Error('Could not reach the game server. Check your connection.');
  }
  let body: Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server sent an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    throw new Error(String(body.error ?? `Request failed (${res.status})`));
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
  const url = requireGameApi();
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        session
          ? { action, code: session.code, token: session.token, ...extra }
          : { action, ...extra },
      ),
    });
  } catch {
    throw new Error('Could not reach the game server. Check your connection.');
  }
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

export async function callGameNoSession(
  action: string,
  extra: Record<string, unknown>,
): Promise<{ token: string; playerId: string; code: string; theme?: string }> {
  const url = requireGameApi();
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...extra }),
    });
  } catch {
    throw new Error('Could not reach the game server. Check your connection.');
  }
  let body: Record<string, unknown>;
  try {
    body = await res.json();
  } catch {
    throw new Error(`The server sent an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    throw new Error(String(body.error ?? `Request failed (${res.status})`));
  }
  if (typeof body.token !== 'string' || typeof body.playerId !== 'string' || typeof body.code !== 'string') {
    throw new Error('The server sent an unexpected response shape.');
  }
  return body as unknown as { token: string; playerId: string; code: string; theme?: string };
}
