import { Session, Snapshot, WalletData, Equip } from './types';
import { GAME_API_URL, isGameApiConfigured } from './gameApi';

function requireGameApi(): string {
  if (!isGameApiConfigured || !GAME_API_URL) {
    throw new Error(
      'Game server is not configured. Set VITE_GAME_API_URL or use the baked Cloud Function URL.',
    );
  }
  return GAME_API_URL;
}

export async function callWallet(
  walletId: string,
  action: 'wallet' | 'buy' | 'equip',
  extra: Record<string, unknown> = {},
): Promise<WalletData> {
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
    throw new Error(String(body.error ?? `Request failed (${res.status})`));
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
