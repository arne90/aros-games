import { Session } from './types';

const KEY = 'blackhat-session';
const WALLET_KEY = 'blackhat-wallet-id';

/**
 * Phase A still uses the Supabase wallet API, which only accepts UUID ids.
 * When signed in, keep a stable per-account UUID in localStorage. Phase B will
 * move wallets to Firebase keyed directly by uid.
 */
export function loadWalletId(preferredUid?: string | null): string {
  const storageKey = preferredUid ? `${WALLET_KEY}:${preferredUid}` : WALLET_KEY;
  let id = localStorage.getItem(storageKey);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = crypto.randomUUID();
    localStorage.setItem(storageKey, id);
  }
  return id;
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (s && typeof s.token === 'string' && typeof s.code === 'string') return s;
  } catch {
    // ignore corrupted storage
  }
  return null;
}

export function saveSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}
