import { CACHE_HISTORY_LIMIT, CACHE_TIER_IDS, WELCOME_CACHE_TIER, newlyMet, type AchievementId, type CacheHistoryEntry, type CacheInventory, type Stats } from './catalog';

export interface Friend { uid: string; name: string }
export interface GiftHistoryEntry { kind: 'gift'; direction: 'sent' | 'received'; uid: string; amount: number; at: number }
export type WalletHistory = CacheHistoryEntry | GiftHistoryEntry;

interface WelcomeCache {
  welcomeCacheGranted?: boolean;
  welcomeCacheUnopened?: boolean;
  caches: CacheInventory;
}

/** Apply to the normalized wallet after any claims, in its read transaction. */
export function grantWelcomeCache(wallet: WelcomeCache): boolean {
  if (wallet.welcomeCacheGranted) return false;
  wallet.caches[WELCOME_CACHE_TIER]++;
  wallet.welcomeCacheGranted = true;
  wallet.welcomeCacheUnopened = true;
  return true;
}

interface Progress extends WelcomeCache {
  btc: number;
  owned: string[];
  equipped: Record<string, string>;
  stats: Stats;
  achievements: AchievementId[];
  bytes: number;
  pity: number;
  history: WalletHistory[];
}

/** Select both device wallets for the account's first successful claim only. */
export function claimableLegacyWallets<T extends { claimedBy?: string }>(legacyClaimed: boolean, wallets: readonly T[]): T[] {
  return legacyClaimed ? [] : wallets.filter((wallet) => !wallet.claimedBy);
}

/** Account cosmetics win conflicts; cumulative progress from both wallets is preserved. */
export function mergeWallets(account: Progress, ...legacy: Progress[]): Progress {
  const stats = { ...account.stats };
  const caches = { ...account.caches };
  let { btc, bytes, pity, equipped } = account;
  for (const wallet of legacy) {
    for (const key of Object.keys(stats) as (keyof Stats)[]) stats[key] += wallet.stats[key];
    for (const tier of CACHE_TIER_IDS) caches[tier] += wallet.caches[tier];
    btc += wallet.btc;
    bytes += wallet.bytes;
    pity = Math.max(pity, wallet.pity);
    equipped = { ...wallet.equipped, ...equipped };
  }
  const wallets = [account, ...legacy];
  const grants = wallets.filter((wallet) => wallet.welcomeCacheGranted);
  const unopened = grants.filter((wallet) => wallet.welcomeCacheUnopened).length;
  // A merged account keeps exactly one welcome cache in total. Each extra grant is
  // taken back from the leaked caches (opened or not), floored at zero so paid or
  // earned caches are only touched when the extra welcome drops were already used.
  const welcomeCacheUnopened = unopened > 0 && unopened === grants.length;
  const extraGrants = Math.max(0, grants.length - 1);
  caches[WELCOME_CACHE_TIER] = Math.max(0, caches[WELCOME_CACHE_TIER] - extraGrants);
  const achievements = [...new Set(wallets.flatMap((wallet) => wallet.achievements))];
  const earned = newlyMet(stats, achievements);
  caches.encrypted += earned.length;
  return {
    btc, bytes, pity, equipped, stats, caches, welcomeCacheGranted: grants.length > 0, welcomeCacheUnopened,
    owned: [...new Set([...wallets.flatMap((wallet) => wallet.owned), ...earned.flatMap((entry) => entry.unlocks)])],
    achievements: [...achievements, ...earned.map((entry) => entry.id)],
    history: wallets.flatMap((wallet) => wallet.history).sort((a, b) => a.at - b.at).slice(-CACHE_HISTORY_LIMIT),
  };
}

export function validUid(uid: unknown): uid is string {
  return typeof uid === 'string' && /^[^/\u0000- \u007f]{1,128}$/.test(uid);
}

export function canRedeemInvite(wallet: { uid?: string; stats: Stats; invitedBy?: string }, referrer: string, referrerExists: boolean): boolean {
  return Boolean(wallet.uid && wallet.uid !== referrer && referrerExists && !wallet.invitedBy && wallet.stats.games === 0);
}

export function firstGameReferrer(wallet: { uid?: string; stats: Stats; invitedBy?: string; inviteRewarded?: boolean }): string | undefined {
  if (!wallet.uid || !wallet.invitedBy || wallet.invitedBy === wallet.uid || wallet.inviteRewarded || wallet.stats.games !== 0) return;
  return wallet.invitedBy;
}

export function positiveAmount(amount: unknown): amount is number {
  return typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0;
}

export function transferGift(sender: { uid?: string; btc: number }, recipient: { uid?: string; btc: number }, amount: unknown) {
  if (!sender.uid || !recipient.uid || sender.uid === recipient.uid) return { error: 'Choose another signed-in player.' };
  if (!positiveAmount(amount)) return { error: 'Enter a positive whole BTC amount.' };
  if (sender.btc < amount) return { error: 'Not enough BTC.' };
  if (!Number.isSafeInteger(recipient.btc + amount)) return { error: 'That amount cannot be credited.' };
  return { debit: sender.btc - amount, credit: recipient.btc + amount };
}

/** Give the most recent game priority and keep each account once. */
export function recentPlayers(uid: string, table: Friend[], previous: Friend[]): Friend[] {
  const seen = new Set([uid]);
  return [...table, ...previous].filter((player) => {
    if (seen.has(player.uid)) return false;
    seen.add(player.uid);
    return true;
  }).slice(0, 20);
}
