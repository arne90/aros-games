import { Session } from './types';

const KEY = 'zeroday-session';
const WALLET_KEY = 'zeroday-wallet-id';
const HANDLE_KEY = 'zeroday-handle';

/**
 * One-time move from the game's old "blackhat-*" keys so existing players keep
 * their wallet id (and with it their BTC and items), session and handle.
 */
function migrateLegacyKeys() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const oldKey = localStorage.key(i);
      if (!oldKey?.startsWith('blackhat-')) continue;
      const newKey = `zeroday-${oldKey.slice('blackhat-'.length)}`;
      const value = localStorage.getItem(oldKey);
      if (value !== null && localStorage.getItem(newKey) === null) localStorage.setItem(newKey, value);
      localStorage.removeItem(oldKey);
    }
  } catch {
    // storage unavailable
  }
}
migrateLegacyKeys();

/**
 * The wallet API only accepts UUID ids. When signed in, keep a stable
 * per-account UUID in localStorage.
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

export function loadHandle(): string {
  try {
    return localStorage.getItem(HANDLE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveHandle(name: string) {
  try {
    localStorage.setItem(HANDLE_KEY, name);
  } catch {
    // storage unavailable
  }
}
