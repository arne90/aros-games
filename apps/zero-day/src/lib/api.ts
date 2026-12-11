import { Session, Snapshot, WalletData, Equip } from './types';
import { FUNCTIONS_URL } from './supabase';

export async function callWallet(
  walletId: string,
  action: 'wallet' | 'buy' | 'equip',
  extra: Record<string, unknown> = {},
): Promise<WalletData> {
  let res: Response;
  try {
    res = await fetch(FUNCTIONS_URL, {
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
  if (typeof body.btc !== 'number' || !Array.isArray(body.owned) || typeof body.equipped !== 'object' || body.equipped === null) {
    throw new Error('The server sent an unexpected wallet response.');
  }
  return body as unknown as WalletData;
}

export async function callGame(
  session: Session | null,
  action: string,
  extra: Record<string, unknown> = {},
): Promise<Snapshot & Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(FUNCTIONS_URL, {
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
    throw new Error(String(body.error ?? `Request failed (${res.status})`));
  }
  if (typeof body.code !== 'string' || typeof body.status !== 'string' || !Array.isArray(body.players)) {
    throw new Error('The server sent an unexpected response shape.');
  }
  return body as unknown as Snapshot & Record<string, unknown>;
}

export async function callGameNoSession(
  action: string,
  extra: Record<string, unknown>,
): Promise<{ token: string; playerId: string; code: string; theme?: string }> {
  let res: Response;
  try {
    res = await fetch(FUNCTIONS_URL, {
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
