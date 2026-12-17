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

const walletStorageKey = (uid?: string | null) => uid ? `${WALLET_KEY}:${uid}` : WALLET_KEY;
const validWalletId = (id: string | null): id is string => !!id && /^[0-9a-f-]{36}$/i.test(id);

export function loadWalletId(preferredUid?: string | null): string {
  const storageKey = walletStorageKey(preferredUid);
  const id = localStorage.getItem(storageKey);
  if (validWalletId(id)) return id;
  const created = crypto.randomUUID();
  localStorage.setItem(storageKey, created);
  return created;
}

export function replaceGuestWallet(uid: string | null | undefined, claimedId: string) {
  const storageKey = walletStorageKey(uid);
  if (localStorage.getItem(storageKey) === claimedId) localStorage.setItem(storageKey, crypto.randomUUID());
}

export function readLegacyGuestWallet(): string | undefined {
  const id = localStorage.getItem(WALLET_KEY);
  return validWalletId(id) ? id : undefined;
}

const INVITE_KEY = 'zeroday-invite-ref';

// Capture on entry, before a sign-in popup or navigation can discard the URL.
try {
  const url = new URL(window.location.href);
  const ref = url.searchParams.get('ref');
  if (ref !== null) {
    url.searchParams.delete('ref');
    window.history.replaceState(window.history.state, '', url.href);
    if (/^[^/\s]{1,128}$/.test(ref)) localStorage.setItem(INVITE_KEY, ref);
  }
} catch { /* Storage or history unavailable. */ }

export function readInvite(): string | null {
  try { return localStorage.getItem(INVITE_KEY); } catch { return null; }
}

export function clearInvite(ref: string) {
  try { if (readInvite() === ref) localStorage.removeItem(INVITE_KEY); } catch { /* Storage unavailable. */ }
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
