/*
 * Zero Day game server — Firebase Cloud Function.
 * All game secrets live here. Clients receive only the information they
 * are allowed to see; the full state never leaves the server.
 */
import { createHash, randomInt, randomUUID } from 'crypto';
import { snapshotRev, snapshotReply } from './rev';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import {
  type State, type Side, type BlackBonus, type ExploitBonus, type NudgeEvent, type Pace, type DebateSeconds,
  TABLE_TALK_CLIENT_VERSION, newRoomPace, isBlackBonus, isExploitBonus, isPace, isDebateSeconds, phaseStartedAt, teamBalance, deckBalance, suggestBalance, nudgeReady, NUDGE_VISIBLE_MS,
  MIN_PLAYERS,
  MAX_PLAYERS,
  startGame,
  alivePlayers,
  blacklist,
  vetoUnlocked,
  knownAllies,
  shuffle,
} from './rules';
import { type ActResult, advanceTimedPhase, projectTimedPhase, timedPhaseAt, voteView, dispatch } from './engine';
import { pickStory } from './stories';
import { actorsNeeded, tableBotReadyAt, botSeatReadyAt, botReady, isBotDriven, runBotStep } from './bots';
import { canRedeemInvite, claimableLegacyWallets, firstGameReferrer, grantWelcomeCache, mergeWallets, positiveAmount, recentPlayers, transferGift, validUid,
  type Friend, type WalletHistory } from './social';
import type { Transaction } from 'firebase-admin/firestore';
import {
  type Stats, type Layer, type AchievementId, HAIR_TINTS, OUTFIT_TINTS, SKIN_TONES,
  OPTION_FIELDS, LAYERS, BTC_PAYOUT, getItem, itemsByLayer, sanitizeEquip, normalizeLegacyEquip, normalizeStats, grantGameRewards,
  CACHE_TIERS, CACHE_HISTORY_LIMIT, PITY_THRESHOLD, isCacheTier, isCacheItem, craftPriceOf, rollCache,
  type CacheInventory, STARTER_ITEMS, WELCOME_CACHE_TIER,
} from './catalog';

setGlobalOptions({ region: 'europe-west1' });
initializeApp();
const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

type Res = {
  status: (code: number) => Res;
  set: (headers: Record<string, string>) => Res;
  json: (body: unknown) => void;
  send: (body?: unknown) => void;
};

function sendJson(res: Res, body: unknown, status = 200) {
  res.status(status).set(corsHeaders).json(body);
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function makeCode(): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return out;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

interface PlayerRow {
  id: string;
  room_id: string;
  token_hash: string;
  name: string;
  seat: number;
  is_host: boolean;
  alive: boolean;
  wallet_id: string | null;
  equipped: Record<string, string> | null;
  is_bot: boolean;
  afk: boolean;
  afk_marked_at: number;
  last_seen: number;
  last_action: number;
}

interface RoomSettings {
  pace: Pace;
  debateSeconds: DebateSeconds;
  storyteller: boolean;
  requestedBlackBonus: BlackBonus;
  exploitBonus: ExploitBonus;
  history: { winner: Side }[];
  winCount: number;
  balanceHandled: number;
  recentStoryIds: number[];
}

interface RoomRow extends RoomSettings {
  id: string;
  code: string;
  theme: string;
  status: string;
  latestEmote?: { from: string; fromId: string; emoji: string; at: number } | null;
}

interface WalletRow {
  id: string;
  btc: number;
  owned: string[];
  equipped: Record<string, string>;
  stats: Stats;
  achievements: AchievementId[];
  caches: CacheInventory;
  welcomeCacheGranted?: boolean;
  welcomeCacheUnopened?: boolean;
  bytes: number;
  pity: number;
  history: WalletHistory[];
  uid?: string;
  name?: string;
  displayName?: string;
  invitedBy?: string;
  inviteRewarded?: boolean;
  recentPlayers?: Friend[];
}

const BOT_NAMES = ['Ada', 'Grace', 'Linus', 'Margaret', 'Dennis', 'Ken', 'Barbara', 'Alan', 'Hedy', 'Guido', 'Radia', 'Bjarne', 'Katherine', 'Woz'];
const ROOM_HISTORY_LIMIT = 60;

const ADMIN_EMAILS = ['arneose@gmail.com'];
const INVITE_REWARD = 300;
const AFK_DISCONNECTED_MS = 20_000;
const AFK_IDLE_MS = 90_000;
const HOST_DISCONNECTED_MS = 30_000;
const HEARTBEAT_MS = 10_000;
const WALLET_ACTIONS = new Set(['wallet', 'buy', 'buy_cache', 'open_cache', 'craft', 'equip', 'profile', 'grant', 'redeem_invite', 'gift', 'ack_notices']);
const SOCIAL_ACTIONS = new Set(['profile', 'grant', 'redeem_invite', 'gift', 'ack_notices']);

class RequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const RELOAD_FOR_TABLE = 'Please reload the page to join this room (new version).';

function requireTableClient(pace: unknown, clientVersion: unknown) {
  if (pace === 'table' && newRoomPace(clientVersion) !== 'table') throw new RequestError(RELOAD_FOR_TABLE, 409);
}

const legacyId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id);
const uidWalletId = (uid: string) => `uid:${uid}`;
const walletRef = (id: string) => db.collection('zd_wallets').doc(id);
const inviteNotices = (id: string) => walletRef(id).collection('notices');

async function verifyIdentity(header: string | undefined, checkRevoked: boolean): Promise<DecodedIdToken | null> {
  if (header === undefined) return null;
  const match = /^Bearer ([^\s]+)$/i.exec(header);
  if (match) {
    try {
      const token = await getAuth().verifyIdToken(match[1], checkRevoked);
      if (token.firebase.sign_in_provider !== 'anonymous' && validUid(token.uid)) return token;
      if (token.firebase.sign_in_provider === 'anonymous') return null;
    } catch { /* Invalid/expired credentials must not fall back to a guest wallet. */ }
  }
  throw new RequestError('Invalid Firebase credentials.', 401);
}

function isAdmin(identity: DecodedIdToken | null): boolean {
  return identity?.email_verified === true && ADMIN_EMAILS.includes(identity.email?.toLowerCase() ?? '');
}

function directWallet(id: string, data?: FirebaseFirestore.DocumentData) {
  if (data?.claimedBy) throw new RequestError('This guest wallet has already been claimed.', 409);
  return readWallet(id, data ?? { owned: STARTER_ITEMS });
}

/** Resolve the verified account and claim each local UUID at most once. */
async function resolveWallet(identity: DecodedIdToken | null, body: Record<string, unknown>, optional = false): Promise<WalletRow | null> {
  const id = identity ? uidWalletId(identity.uid) : body.walletId;
  if (typeof id !== 'string' || (!identity && !legacyId(id))) {
    if (optional && (id == null || id === '')) return null;
    throw new RequestError('Invalid wallet id.', 400);
  }
  const ref = walletRef(id);
  const legacyIds = identity ? [...new Set([body.walletId, body.guestWalletId].filter(legacyId))] : [];
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    const legacyClaimed = existing.get('legacyClaimed') === true;
    const legacy = legacyClaimed ? [] : await Promise.all(legacyIds.map((uuid) => tx.get(walletRef(uuid))));
    let wallet = directWallet(id, existing.data());
    let changed = !existing.exists;
    if (identity) {
      const metadata = { uid: identity.uid, email: identity.email ?? null, name: cleanStr(identity.name, 100) };
      const claimed = claimableLegacyWallets(legacyClaimed, legacy.flatMap((snap) => {
        const data = snap.data();
        return data ? [{ snap, data, claimedBy: data.claimedBy }] : [];
      }));
      if (claimed.length) {
        wallet = { ...wallet, ...mergeWallets(wallet, ...claimed.map(({ snap, data }) => readWallet(snap.id, data))) };
        for (const { snap } of claimed) tx.update(snap.ref, { claimedBy: identity.uid, updated_at: FieldValue.serverTimestamp() });
        changed = true;
      }
      changed = changed || existing.get('name') !== metadata.name || existing.get('email') !== metadata.email || wallet.uid !== identity.uid;
      wallet = { ...wallet, uid: metadata.uid, name: metadata.name };
      if (grantWelcomeCache(wallet)) changed = true;
      if (changed) tx.set(ref, { ...wallet, ...metadata, ...(claimed.length ? { legacyClaimed: true } : {}), updated_at: FieldValue.serverTimestamp() }, { merge: true });
    } else {
      if (grantWelcomeCache(wallet)) changed = true;
      if (changed) tx.set(ref, { ...wallet, updated_at: FieldValue.serverTimestamp() }, { merge: true });
    }
    return wallet;
  });
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function normalizeHistory(raw: unknown): WalletHistory[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-CACHE_HISTORY_LIMIT).filter((entry): entry is WalletHistory => {
    if (!entry || typeof entry !== 'object') return false;
    if (entry.kind === 'gift') return (entry.direction === 'sent' || entry.direction === 'received')
      && validUid(entry.uid) && positiveAmount(entry.amount) && count(entry.at) === entry.at;
    if (!isCacheTier(entry.tier)) return false;
    const item = typeof entry.itemId === 'string' ? getItem(entry.itemId) : undefined;
    return !!item && isCacheItem(item) && item.rarity === entry.rarity && typeof entry.duplicate === 'boolean'
      && count(entry.bytes) === entry.bytes && count(entry.newPity) === entry.newPity && count(entry.at) === entry.at;
  });
}

function readWallet(id: string, data: FirebaseFirestore.DocumentData): WalletRow {
  return {
    id,
    btc: count(data.btc),
    owned: Array.isArray(data.owned) ? data.owned as string[] : [],
    equipped: normalizeLegacyEquip(data.equipped) as Record<string, string>,
    stats: normalizeStats(data.stats),
    achievements: Array.isArray(data.achievements) ? data.achievements as AchievementId[] : [],
    caches: {
      leaked: count(data.caches?.leaked), encrypted: count(data.caches?.encrypted),
      blackbox: count(data.caches?.blackbox), zeroday: count(data.caches?.zeroday),
    },
    welcomeCacheGranted: data.welcomeCacheGranted === true,
    welcomeCacheUnopened: data.welcomeCacheGranted === true && data.welcomeCacheUnopened === true && count(data.caches?.[WELCOME_CACHE_TIER]) > 0,
    bytes: count(data.bytes),
    pity: Math.min(count(data.pity), PITY_THRESHOLD - 1),
    history: normalizeHistory(data.history),
    uid: validUid(data.uid) ? data.uid : undefined,
    name: cleanStr(data.name, 100) || undefined,
    displayName: cleanStr(data.displayName, 20) || undefined,
    invitedBy: validUid(data.invitedBy) ? data.invitedBy : undefined,
    inviteRewarded: data.inviteRewarded === true,
    recentPlayers: Array.isArray(data.recentPlayers)
      ? data.recentPlayers.filter((player) => validUid(player?.uid) && typeof player.name === 'string').slice(0, 20)
      : [],
  };
}

function walletView(wallet: WalletRow) {
  const { btc, owned, stats, achievements, caches, bytes, pity, history, displayName } = wallet;
  return { btc, owned, equipped: sanitizeEquip(wallet.equipped, new Set(owned)), stats, achievements,
    caches, bytes, pity, history, cacheTiers: CACHE_TIERS, displayName: displayName ?? null };
}

function friendOf(uid: string, data: FirebaseFirestore.DocumentData): Friend {
  return { uid, name: cleanStr(data.displayName, 20) || cleanStr(data.name, 20) || 'Player' };
}

async function accountView(wallet: WalletRow, identity: DecodedIdToken | null) {
  const base = { ...walletView(wallet), uid: wallet.uid ?? null, isAdmin: isAdmin(identity) };
  if (!wallet.uid) return { ...base, friends: [], pendingNotices: [] };
  const [inviter, invitees, notices] = await Promise.all([
    wallet.invitedBy ? walletRef(uidWalletId(wallet.invitedBy)).get() : null,
    db.collection('zd_wallets').where('invitedBy', '==', wallet.uid).get(),
    inviteNotices(wallet.id).orderBy('at').limit(20).get(),
  ]);
  const friends = new Map((wallet.recentPlayers ?? []).map((player) => [player.uid, player]));
  if (wallet.invitedBy && inviter?.exists) friends.set(wallet.invitedBy, friendOf(wallet.invitedBy, inviter.data()!));
  for (const doc of invitees.docs) {
    const data = doc.data();
    if (!validUid(data.uid) || data.uid === wallet.uid) continue;
    if (data.inviteRewarded === true) friends.set(data.uid, friendOf(data.uid, data));
    else friends.delete(data.uid);
  }
  return { ...base, friends: [...friends.values()], pendingNotices: notices.docs.map((doc) => ({ id: doc.id, ...doc.data() })) };
}

function cleanStr(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

async function emit(roomId: string, kind: string, payload: Record<string, unknown> = {}) {
  const cleanPayload = Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  );
  await db.collection('zd_events').add({
    roomId,
    kind,
    payload: cleanPayload,
    created_at: FieldValue.serverTimestamp(),
  });
}

function readRoomSettings(data: FirebaseFirestore.DocumentData): RoomSettings {
  const history: { winner: Side }[] = Array.isArray(data.history)
    ? data.history.filter((entry) => entry?.winner === 'white' || entry?.winner === 'black').slice(-ROOM_HISTORY_LIMIT)
    : [];
  return {
    pace: isPace(data.pace) ? data.pace : 'quick',
    debateSeconds: isDebateSeconds(data.debateSeconds) ? data.debateSeconds : 0,
    storyteller: data.storyteller !== false,
    requestedBlackBonus: isBlackBonus(data.requestedBlackBonus) ? data.requestedBlackBonus : isBlackBonus(data.blackBonus) ? data.blackBonus : 0,
    exploitBonus: isExploitBonus(data.exploitBonus) ? data.exploitBonus : 0,
    history,
    winCount: Math.max(count(data.winCount), history.length),
    balanceHandled: count(data.balanceHandled),
    recentStoryIds: Array.isArray(data.recentStoryIds)
      ? data.recentStoryIds.filter(Number.isSafeInteger).slice(-10) : [],
  };
}

function lobbyBalance(settings: RoomSettings, playerCount: number) {
  return teamBalance(Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, playerCount)), settings.requestedBlackBonus);
}

async function findRoomByCode(code: string): Promise<RoomRow | null> {
  const snap = await db.collection('zd_rooms').where('code', '==', code).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const data = doc.data();
  return {
    ...readRoomSettings(data),
    id: doc.id,
    code: String(data.code),
    theme: String(data.theme ?? 'terminal'),
    status: String(data.status ?? 'lobby'),
    latestEmote: data.latestEmote ?? null,
  };
}

function roster(roomId: string) {
  return db.collection('zd_players').where('roomId', '==', roomId);
}

function readPlayers(snap: FirebaseFirestore.QuerySnapshot, roomId: string): PlayerRow[] {
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      room_id: roomId,
      token_hash: String(d.token_hash ?? ''),
      name: String(d.name ?? ''),
      seat: Number(d.seat ?? 0),
      is_host: Boolean(d.is_host),
      alive: d.alive !== false,
      wallet_id: (d.wallet_id as string | null) ?? null,
      equipped: normalizeLegacyEquip(d.equipped) as Record<string, string>,
      is_bot: Boolean(d.is_bot),
      afk: d.afk === true,
      afk_marked_at: d.afk_marked_at?.toMillis?.() ?? 0,
      last_seen: d.last_seen?.toMillis?.() ?? 0,
      last_action: d.last_action?.toMillis?.() ?? 0,
    } satisfies PlayerRow;
  }).sort((a, b) => a.seat - b.seat);
}

async function listPlayers(roomId: string) {
  return readPlayers(await roster(roomId).get(), roomId);
}

async function deleteRoomCascade(roomId: string) {
  const batch = db.batch();
  batch.delete(db.collection('zd_rooms').doc(roomId));
  batch.delete(db.collection('zd_games').doc(roomId));
  const players = await db.collection('zd_players').where('roomId', '==', roomId).get();
  players.docs.forEach((doc) => batch.delete(doc.ref));
  const events = await db.collection('zd_events').where('roomId', '==', roomId).limit(400).get();
  events.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();
}

export const game = onRequest({ region: 'europe-west1', cors: false, invoker: 'public' }, async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.status(200).set(corsHeaders).send('');
    return;
  }
  try {
    if (req.method !== 'POST') {
      sendJson(res as unknown as Res, { error: 'POST only' }, 405);
      return;
    }
    const body = (typeof req.body === 'object' && req.body) ? req.body as Record<string, unknown> : {};
    const action = String(body.action ?? '');

    const identity = await verifyIdentity(req.get('Authorization'), action === 'gift' || action === 'grant');
    if (SOCIAL_ACTIONS.has(action) && !identity) throw new RequestError('Sign in to use this feature.', 403);
    if (action === 'grant' && !isAdmin(identity)) throw new RequestError('Admin access required.', 403);
    const resolvedWallet = WALLET_ACTIONS.has(action) ? await resolveWallet(identity, body) : null;
    const walletId = resolvedWallet?.id ?? '';

    switch (action) {
      case 'create': {
        const wallet = await resolveWallet(identity, body, true);
        const name = cleanStr(body.name, 20) || wallet?.displayName || 'Player';
        let code = makeCode();
        for (let attempt = 0; attempt < 5; attempt++) {
          const existing = await findRoomByCode(code);
          if (!existing) break;
          code = makeCode();
        }
        const theme = ['terminal', 'grid', 'server', 'noir'].includes(String(body.theme))
          ? String(body.theme)
          : 'terminal';
        const roomRef = db.collection('zd_rooms').doc();
        const token = randomUUID();
        const playerRef = db.collection('zd_players').doc();
        await db.runTransaction(async (tx) => {
          if (wallet) directWallet(wallet.id, (await tx.get(walletRef(wallet.id))).data());
          tx.set(roomRef, { ...readRoomSettings({ pace: newRoomPace(body.clientVersion) }), code, theme, status: 'lobby', created_at: FieldValue.serverTimestamp() });
          tx.set(playerRef, seatData(roomRef.id, token, name, 0, true, wallet));
        });
        await emit(roomRef.id, 'lobby');
        sendJson(res as unknown as Res, { token, playerId: playerRef.id, code, theme });
        return;
      }

      case 'join': {
        const code = cleanStr(body.code, 5).toUpperCase();
        const room = await findRoomByCode(code);
        if (!room) throw new RequestError('Room not found — check the code.', 404);
        requireTableClient(room.pace, body.clientVersion);
        const wallet = await resolveWallet(identity, body, true);
        const name = cleanStr(body.name, 20) || wallet?.displayName || 'Player';
        const token = randomUUID();
        const playerRef = db.collection('zd_players').doc();
        const roomRef = db.collection('zd_rooms').doc(room.id);
        await db.runTransaction(async (tx) => {
          const data = (await tx.get(roomRef)).data();
          if (data?.status !== 'lobby') throw new RequestError('That game has already started.', 400);
          requireTableClient(data.pace, body.clientVersion);
          const players = readPlayers(await tx.get(roster(room.id)), room.id);
          if (players.length >= MAX_PLAYERS) throw new RequestError('This room is full.', 400);
          if (wallet) {
            if (players.some((p) => p.wallet_id === wallet.id)) throw new RequestError('This wallet already has a seat.', 409);
            directWallet(wallet.id, (await tx.get(walletRef(wallet.id))).data());
            if (identity) {
              const ids = [...new Set(players.map((p) => p.wallet_id).filter(legacyId))];
              const legacy = await Promise.all(ids.map((id) => tx.get(walletRef(id))));
              if (legacy.some((old) => old.get('claimedBy') === identity.uid)) throw new RequestError('This wallet already has a seat.', 409);
            }
          }
          if (players.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new RequestError('That name is taken in this room.', 400);
          const seats = new Set(players.map((p) => p.seat));
          let seat = 0;
          while (seats.has(seat)) seat++;
          // Serialize roster additions even when concurrent joins see no matching player row.
          tx.update(roomRef, { rosterVersion: FieldValue.increment(1) });
          tx.set(playerRef, seatData(room.id, token, name, seat, false, wallet));
        });
        await emit(room.id, 'lobby');
        sendJson(res as unknown as Res, { token, playerId: playerRef.id, code: room.code, theme: room.theme });
        return;
      }

      case 'wallet': {
        sendJson(res as unknown as Res, await accountView(resolvedWallet!, identity));
        return;
      }

      case 'profile':
      case 'grant':
      case 'redeem_invite':
      case 'gift':
      case 'ack_notices': {
        sendJson(res as unknown as Res, await accountView(await socialAction(action, walletId, body), identity));
        return;
      }

      case 'buy': {
        const itemId = cleanStr(body.itemId, 40);
        const item = getItem(itemId);
        if (!item) {
          sendJson(res as unknown as Res, { error: 'Unknown item.' }, 400);
          return;
        }
        if (item.unlock) {
          sendJson(res as unknown as Res, { error: 'That item is earned by an achievement and cannot be bought.' }, 400);
          return;
        }
        const ref = walletRef(walletId);
        const result = await db.runTransaction(async (tx) => {
          const wallet = directWallet(walletId, (await tx.get(ref)).data());
          if (wallet.owned.includes(itemId) || item.price === 0) return { error: 'You already own this.' };
          if (wallet.btc < item.price) return { error: 'Not enough BTC.' };
          wallet.btc -= item.price;
          wallet.owned.push(itemId);
          tx.update(ref, { btc: wallet.btc, owned: wallet.owned, updated_at: FieldValue.serverTimestamp() });
          return wallet;
        });
        if ('error' in result) sendJson(res as unknown as Res, result, 400);
        else sendJson(res as unknown as Res, await accountView(result, identity));
        return;
      }

      case 'buy_cache':
      case 'open_cache':
      case 'craft': {
        const tier = body.tier;
        const item = action === 'craft' ? getItem(cleanStr(body.itemId, 40)) : undefined;
        if (action === 'craft' ? !item || !isCacheItem(item) : !isCacheTier(tier)) {
          sendJson(res as unknown as Res, { error: action === 'craft' ? 'That item cannot be crafted.' : 'Unknown cache tier.' }, 400);
          return;
        }
        const ref = walletRef(walletId);
        const result = await db.runTransaction(async (tx) => {
          const wallet = directWallet(walletId, (await tx.get(ref)).data());
          const updated_at = FieldValue.serverTimestamp();
          if (item) {
            if (wallet.owned.includes(item.id)) return { error: 'You already own this.' };
            const price = craftPriceOf(item.rarity);
            if (wallet.bytes < price) return { error: 'Not enough Bytes.' };
            wallet.bytes -= price;
            wallet.owned.push(item.id);
            tx.update(ref, { bytes: wallet.bytes, owned: wallet.owned, updated_at });
            return wallet;
          }
          if (!isCacheTier(tier)) return { error: 'Unknown cache tier.' };
          if (action === 'buy_cache') {
            const { price } = CACHE_TIERS[tier];
            if (wallet.btc < price) return { error: 'Not enough BTC.' };
            wallet.btc -= price;
            wallet.caches[tier]++;
            tx.update(ref, { btc: wallet.btc, caches: wallet.caches, updated_at });
            return wallet;
          }
          if (wallet.caches[tier] < 1) return { error: 'You have no unopened caches of this tier.' };
          // Firestore may retry; the drop used by the committed attempt is the only one returned.
          const drop = rollCache(tier, new Set(wallet.owned), wallet.pity, randomInt);
          wallet.caches[tier]--;
          if (tier === WELCOME_CACHE_TIER) wallet.welcomeCacheUnopened = false;
          if (!drop.duplicate) wallet.owned.push(drop.itemId);
          wallet.bytes += drop.bytes;
          wallet.pity = drop.newPity;
          wallet.history = [...wallet.history, { ...drop, tier, at: Date.now() }].slice(-CACHE_HISTORY_LIMIT);
          const { caches, owned, bytes, pity, history } = wallet;
          tx.update(ref, { caches, owned, bytes, pity, history, welcomeCacheUnopened: wallet.welcomeCacheUnopened, updated_at });
          return { drop, wallet };
        });
        if ('error' in result) sendJson(res as unknown as Res, result, 400);
        else if ('drop' in result) sendJson(res as unknown as Res, { drop: result.drop, wallet: await accountView(result.wallet, identity) });
        else sendJson(res as unknown as Res, await accountView(result, identity));
        return;
      }

      case 'equip': {
        const ref = walletRef(walletId);
        const result = await db.runTransaction(async (tx) => {
          const wallet = directWallet(walletId, (await tx.get(ref)).data());
          const owned = new Set(wallet.owned);
          const raw = normalizeLegacyEquip(body.equip);
          const equipped = sanitizeEquip(body.equip, owned);
          for (const layer of LAYERS) {
            if (raw[layer] != null && raw[layer] !== equipped[layer]) {
              return { error: `You do not own that ${layer}.` };
            }
          }
          tx.update(ref, { equipped, updated_at: FieldValue.serverTimestamp() });
          return { ...wallet, equipped };
        });
        if ('error' in result) sendJson(res as unknown as Res, result, 400);
        else sendJson(res as unknown as Res, await accountView(result, identity));
        return;
      }

      default: {
        const code = cleanStr(body.code, 5).toUpperCase();
        const token = cleanStr(body.token, 64);
        if (!code || !token) {
          sendJson(res as unknown as Res, { error: 'Missing credentials' }, 401);
          return;
        }
        const tokenHash = hashToken(token);
        const room = await findRoomByCode(code);
        if (!room) {
          sendJson(res as unknown as Res, { error: 'Room not found.' }, 404);
          return;
        }
        const players = await listPlayers(room.id);
        const me = players.find((p) => p.token_hash === tokenHash);
        if (!me) {
          sendJson(res as unknown as Res, { error: 'You are not in this room.' }, 403);
          return;
        }
        if (me.wallet_id?.startsWith('uid:') && (!identity || me.wallet_id !== uidWalletId(identity.uid))) {
          throw new RequestError('Sign in to the account that joined this room.', 401);
        }
        if (action !== 'act' && action !== 'back') await touchPlayer(me, action);
        const result = await handleAction(action, body, room, players, me);
        sendJson(res as unknown as Res, result.body, result.status);
        return;
      }
    }
  } catch (e) {
    sendJson(res as unknown as Res, { error: e instanceof Error ? e.message : 'Server error' }, e instanceof RequestError ? e.status : 500);
  }
});

function seatData(roomId: string, token: string, name: string, seat: number, host: boolean, wallet: WalletRow | null) {
  return { roomId, token_hash: hashToken(token), name, seat, is_host: host, alive: true, is_bot: false,
    wallet_id: wallet?.id ?? null, equipped: wallet ? sanitizeEquip(wallet.equipped, new Set(wallet.owned)) : {},
    last_seen: FieldValue.serverTimestamp() };
}

async function socialAction(action: string, id: string, body: Record<string, unknown>): Promise<WalletRow> {
  const ref = walletRef(id);
  return db.runTransaction(async (tx) => {
    const wallet = directWallet(id, (await tx.get(ref)).data());
    const updated_at = FieldValue.serverTimestamp();
    switch (action) {
      case 'profile': {
        const displayName = cleanStr(body.displayName, 20);
        if (!displayName) throw new RequestError('Enter a display name.', 400);
        tx.update(ref, { displayName, updated_at });
        return { ...wallet, displayName };
      }
      case 'grant': {
        const amount = body.amount;
        if (!positiveAmount(amount) || amount > 1_000_000) throw new RequestError('Enter an amount from 1 to 1,000,000 BTC.', 400);
        const btc = wallet.btc + amount;
        if (!Number.isSafeInteger(btc)) throw new RequestError('That amount cannot be credited.', 400);
        tx.update(ref, { btc, updated_at });
        return { ...wallet, btc };
      }
      case 'redeem_invite': {
        const referrer = body.ref;
        if (!validUid(referrer) || !canRedeemInvite(wallet, referrer, true)) return wallet;
        const inviter = await tx.get(walletRef(uidWalletId(referrer)));
        if (canRedeemInvite(wallet, referrer, inviter.get('uid') === referrer)) {
          tx.update(ref, { invitedBy: referrer, updated_at });
          return { ...wallet, invitedBy: referrer };
        }
        return wallet;
      }
      case 'gift': {
        const to = body.toUid;
        const amount = body.amount;
        if (!validUid(to) || to === wallet.uid) throw new RequestError('Choose another signed-in player.', 400);
        if (!positiveAmount(amount)) throw new RequestError('Enter a positive whole BTC amount.', 400);
        const other = walletRef(uidWalletId(to));
        const recipient = readWallet(other.id, (await tx.get(other)).data() ?? {});
        const result = transferGift(wallet, recipient, amount);
        if ('error' in result) throw new RequestError(result.error!, 400);
        const at = Date.now();
        const history = [...wallet.history, { kind: 'gift', direction: 'sent', uid: to, amount, at } as const].slice(-CACHE_HISTORY_LIMIT);
        const received = [...recipient.history, { kind: 'gift', direction: 'received', uid: wallet.uid, amount, at } as const].slice(-CACHE_HISTORY_LIMIT);
        tx.update(ref, { btc: result.debit, history, updated_at });
        tx.update(other, {
          ...(grantWelcomeCache(recipient) ? { caches: recipient.caches, welcomeCacheGranted: true, welcomeCacheUnopened: true } : {}),
          btc: result.credit, history: received, updated_at,
        });
        return { ...wallet, btc: result.debit, history };
      }
      case 'ack_notices': {
        const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter(legacyId))].slice(0, 20) : [];
        for (const noticeId of ids) tx.delete(inviteNotices(id).doc(noticeId));
        return wallet;
      }
      default:
        throw new RequestError('Unknown action.', 400);
    }
  });
}

async function handleAction(
  action: string,
  body: Record<string, unknown>,
  room: RoomRow,
  players: PlayerRow[],
  me: PlayerRow,
): Promise<{ body: unknown; status: number }> {
  const roomId = room.id;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;

  switch (action) {
    case 'snapshot': {
      return { body: snapshotReply(await buildSnapshot(room, players, me), body.rev), status: 200 };
    }

    case 'lobby': {
      if (me.is_host && typeof body.theme === 'string') {
        const theme = body.theme;
        if (['terminal', 'grid', 'server', 'noir'].includes(theme) && theme !== room.theme) {
          await db.collection('zd_rooms').doc(roomId).update({ theme });
          room.theme = theme;
          await emit(roomId, 'lobby');
        }
      }
      return { body: await buildSnapshot(room, players, me), status: 200 };
    }

    case 'leave': {
      const humans = players.filter((p) => p.id !== me.id && !p.is_bot);
      if (humans.length === 0) {
        await deleteRoomCascade(roomId);
        return { body: { ok: true, roomClosed: true }, status: 200 };
      }
      if (room.status === 'playing') {
        return { body: { error: 'You cannot leave mid-game. The host can end the game.' }, status: 400 };
      }
      await db.collection('zd_players').doc(me.id).delete();
      if (me.is_host) {
        await db.collection('zd_players').doc(humans[0].id).update({ is_host: true });
      }
      await emit(roomId, 'lobby');
      return { body: { ok: true }, status: 200 };
    }

    case 'settings': {
      const roomRef = db.collection('zd_rooms').doc(roomId);
      await db.runTransaction(async (tx) => {
        const data = (await tx.get(roomRef)).data();
        if (data?.status !== 'lobby') throw new RequestError('Room settings can only change in the lobby.', 400);
        const current = readPlayers(await tx.get(roster(roomId)), roomId);
        if (!current.some((p) => p.id === me.id && p.is_host)) throw new RequestError('Only the host can change room settings.', 403);
        const settings = readRoomSettings(data);
        const balance = lobbyBalance(settings, current.length);
        const options = ['storyteller', 'blackBonus', 'exploitBonus', 'balanceDecision', 'pace', 'debateSeconds'].filter((key) => key in body);
        if (options.length !== 1) throw new RequestError('Choose one room setting to change.', 400);
        if (options[0] === 'storyteller' && typeof body.storyteller === 'boolean') {
          tx.update(roomRef, { storyteller: body.storyteller });
        } else if (options[0] === 'blackBonus' && isBlackBonus(body.blackBonus)) {
          if (body.blackBonus < balance.minBlackBonus || body.blackBonus > balance.maxBlackBonus) {
            throw new RequestError('That team mix is not available for this table size.', 400);
          }
          tx.update(roomRef, { requestedBlackBonus: body.blackBonus, balanceHandled: settings.winCount });
        } else if (options[0] === 'exploitBonus' && isExploitBonus(body.exploitBonus)) {
          tx.update(roomRef, { exploitBonus: body.exploitBonus, balanceHandled: settings.winCount });
        } else if (options[0] === 'pace' && isPace(body.pace)) {
          tx.update(roomRef, { pace: body.pace });
        } else if (options[0] === 'debateSeconds' && isDebateSeconds(body.debateSeconds)) {
          tx.update(roomRef, { debateSeconds: body.debateSeconds });
        } else if (options[0] === 'balanceDecision' && (body.balanceDecision === 'accept' || body.balanceDecision === 'dismiss')) {
          const suggestion = suggestBalance(settings.history, settings.winCount, settings.balanceHandled, balance, settings.exploitBonus);
          if (!suggestion || body.suggestionId !== suggestion.id) throw new RequestError('That balance suggestion is no longer available.', 409);
          const change = suggestion.change.blackBonus !== undefined
            ? { requestedBlackBonus: suggestion.change.blackBonus }
            : { exploitBonus: suggestion.change.exploitBonus };
          tx.update(roomRef, { balanceHandled: settings.winCount, ...(body.balanceDecision === 'accept' ? change : {}) });
        } else {
          throw new RequestError('Invalid room setting.', 400);
        }
      });
      await emit(roomId, 'lobby');
      const [currentRoom, current] = await Promise.all([findRoomByCode(room.code), listPlayers(roomId)]);
      if (!currentRoom) throw new RequestError('Room not found.', 404);
      return { body: await buildSnapshot(currentRoom, current, current.find((p) => p.id === me.id) ?? me), status: 200 };
    }

    case 'add_bots': {
      const requested = body.count ?? 1;
      if (!positiveAmount(requested) || requested > MAX_PLAYERS) throw new RequestError('Enter a valid bot count.', 400);
      const roomRef = db.collection('zd_rooms').doc(roomId);
      await db.runTransaction(async (tx) => {
        if ((await tx.get(roomRef)).data()?.status !== 'lobby') throw new RequestError('Bots can only be added before the game starts.', 400);
        const current = readPlayers(await tx.get(roster(roomId)), roomId);
        if (!current.some((p) => p.id === me.id && p.is_host)) throw new RequestError('Only the host can add bots.', 403);
        const want = Math.min(requested, MAX_PLAYERS - current.length);
        if (want <= 0) throw new RequestError('The room is full.', 400);
        const taken = new Set(current.map((p) => p.name.toLowerCase()));
        const seats = new Set(current.map((p) => p.seat));
        const names = shuffle(BOT_NAMES.filter((n) => !taken.has(n.toLowerCase())));
        tx.update(roomRef, { rosterVersion: FieldValue.increment(1) });
        for (let i = 0; i < want; i++) {
          let seat = 0;
          while (seats.has(seat)) seat++;
          seats.add(seat);
          tx.set(db.collection('zd_players').doc(), {
            ...seatData(roomId, randomUUID(), names[i], seat, false, null),
            is_bot: true,
            equipped: randomBotLook(),
          });
        }
      });
      await emit(roomId, 'lobby');
      return { body: { ok: true }, status: 200 };
    }

    case 'bots': {
      if (room.status !== 'playing' || !canManageBots(players, me)) {
        return { body: await buildSnapshot(room, players, me), status: 200 };
      }
      const saved = await mutateGame(roomId, me.id, (state, currentPlayers, actor, now) => {
        if (!state.order.includes(actor.id) || !canManageBots(currentPlayers, actor, now)) return { error: NOOP };
        const botIds = new Set(currentPlayers.filter((p) => botReady(p, now)).map((p) => p.id));
        const afkIds = new Set(currentPlayers.filter((p) => !p.is_bot && p.afk).map((p) => p.id));
        const r = runBotStep(state, (id) => botIds.has(id), nameOf, (id) => afkIds.has(id), now);
        if (r.error) return r;
        return r.acted ? {} : { error: NOOP };
      });
      if (saved.error && saved.error !== NOOP && !saved.state) return { body: { error: saved.error }, status: saved.status ?? 400 };
      return { body: saved.state ? await refreshedSnapshot(room, me) : await buildSnapshot(room, players, me), status: 200 };
    }

    case 'back': {
      await touchPlayer(me, action);
      return { body: await buildSnapshot(room, players, me), status: 200 };
    }

    case 'kick': {
      const targetId = String(body.playerId ?? '');
      if (targetId === me.id) return { body: { error: 'You cannot remove yourself.' }, status: 400 };
      if (room.status === 'playing') {
        const saved = await mutateGame(roomId, me.id, (state, currentPlayers, actor) => {
          const target = currentPlayers.find((p) => p.id === targetId);
          if (!state.order.includes(actor.id) || !canManageBots(currentPlayers, actor)) return { error: 'Only the host can do this while connected.', status: 403 };
          if (!target || !canMarkAfk(state, target)) return { error: 'That player is not eligible for AFK takeover yet.' };
          return { markAfkId: targetId };
        });
        if (saved.error) return { body: { error: saved.error }, status: saved.status ?? 400 };
        return { body: await refreshedSnapshot(room, me), status: 200 };
      }
      if (!me.is_host) return { body: { error: 'Only the host can do this.' }, status: 403 };
      if (room.status !== 'lobby') return { body: { error: 'The game is already over.' }, status: 400 };
      const roomRef = db.collection('zd_rooms').doc(roomId);
      await db.runTransaction(async (tx) => {
        if ((await tx.get(roomRef)).data()?.status !== 'lobby') throw new RequestError('The game has already started.', 400);
        const current = readPlayers(await tx.get(roster(roomId)), roomId);
        if (!current.some((p) => p.id === me.id && p.is_host)) throw new RequestError('Only the host can do this.', 403);
        if (!current.some((p) => p.id === targetId)) return;
        tx.delete(db.collection('zd_players').doc(targetId));
      });
      await emit(roomId, 'lobby');
      return { body: { ok: true }, status: 200 };
    }

    case 'start': {
      if (!me.is_host) return { body: { error: 'Only the host can start the game.' }, status: 400 };
      if (room.status !== 'lobby') return { body: { error: 'The game already started.' }, status: 400 };
      const roomRef = db.collection('zd_rooms').doc(roomId);
      const gameRef = db.collection('zd_games').doc(roomId);
      const started = await db.runTransaction(async (tx) => {
        const data = (await tx.get(roomRef)).data();
        if (data?.status !== 'lobby') return false;
        const settings = readRoomSettings(data);
        requireTableClient(settings.pace, body.clientVersion);
        const current = readPlayers(await tx.get(roster(roomId)), roomId);
        if (!current.some((p) => p.id === me.id && p.is_host)) throw new RequestError('Only the host can start the game.', 403);
        if (current.length < MIN_PLAYERS || current.length > MAX_PLAYERS) throw new RequestError(`You need ${MIN_PLAYERS}–${MAX_PLAYERS} players to start.`, 400);
        const story = settings.storyteller ? pickStory(settings.recentStoryIds) : null;
        const state = startGame(current.map((p) => p.id), settings.requestedBlackBonus, story?.text ?? null, settings.exploitBonus,
          { pace: settings.pace, debateSeconds: settings.debateSeconds });
        tx.set(gameRef, { roomId, state, updated_at: FieldValue.serverTimestamp() });
        tx.update(roomRef, {
          status: 'playing', latestEmote: null,
          ...(story ? { recentStoryIds: [...settings.recentStoryIds, story.id].slice(-10) } : {}),
        });
        return true;
      });
      if (!started) return { body: { error: 'The game already started.' }, status: 400 };
      await emit(roomId, 'start');
      return { body: { ok: true }, status: 200 };
    }

    case 'abort': {
      if (!me.is_host) return { body: { error: 'Only the host can end the game.' }, status: 400 };
      const batch = db.batch();
      batch.update(db.collection('zd_rooms').doc(roomId), { status: 'lobby', latestEmote: null });
      batch.delete(db.collection('zd_games').doc(roomId));
      for (const p of players) {
        batch.update(db.collection('zd_players').doc(p.id), { alive: true, afk: false });
      }
      await batch.commit();
      await emit(roomId, 'lobby');
      return { body: { ok: true }, status: 200 };
    }

    case 'emote': {
      const WHITELIST = ['skull', 'party', 'thumbsup', 'fire', 'eyes', 'warning', 'laugh', 'shield'];
      const emoji = String(body.emoji ?? '');
      if (!WHITELIST.includes(emoji)) return { body: { error: 'Unknown emote.' }, status: 400 };
      const latestEmote = { from: me.name, fromId: me.id, emoji, at: Date.now() };
      const roomRef = db.collection('zd_rooms').doc(roomId);
      await db.runTransaction(async (tx) => {
        const data = (await tx.get(roomRef)).data();
        if (!data) throw new RequestError('Room not found.', 404);
        if (data.status === 'playing') {
          const state = (await tx.get(db.collection('zd_games').doc(roomId))).get('state') as State | undefined;
          // Silence only matters while the game is live; after game over everyone can react.
          if (state && state.phase !== 'game_over' && !alivePlayers(state).includes(me.id)) {
            throw new RequestError('Locked-out players cannot send emotes.', 403);
          }
        }
        tx.update(roomRef, { latestEmote });
      });
      await emit(roomId, 'emote', { from: me.name, fromId: me.id, emoji });
      return { body: { ok: true }, status: 200 };
    }

    case 'nudge': {
      const targetId = typeof body.playerId === 'string' ? body.playerId : '';
      const roomRef = db.collection('zd_rooms').doc(roomId);
      const gameRef = db.collection('zd_games').doc(roomId);
      const mustCommit = await db.runTransaction(async (tx) => {
        const [roomSnap, gameSnap, current] = await Promise.all([tx.get(roomRef), tx.get(gameRef), tx.get(roster(roomId))]);
        const stored = gameSnap.get('state') as State | undefined;
        const at = Date.now();
        const state = stored && projectTimedPhase(stored, at);
        if (roomSnap.get('status') !== 'playing' || !stored || !state || stored.phase === 'game_over') {
          throw new RequestError('There is no active phase to nudge in.', 400);
        }
        // Release this transaction before using the shared deadline commit.
        if (state.phase === 'game_over') return true;
        const seats = readPlayers(current, roomId);
        const actor = seats.find((p) => p.id === me.id);
        if (!actor || actor.is_bot || !alivePlayers(state).includes(actor.id)) throw new RequestError('Locked-out players cannot send nudges.', 403);
        const target = seats.find((p) => p.id === targetId);
        if (!target || target.id === actor.id || isBotDriven(target) || !actorsNeeded(state).includes(target.id)) {
          throw new RequestError('That player is not waiting to act.', 400);
        }
        if (!canNudgeTarget(state, actor.id, target, at)) throw new RequestError('It is too soon to nudge that player.', 429);
        const event: NudgeEvent = {
          id: randomUUID(), from: actor.name, targetId, at, phaseStartedAt: phaseStartedAt(state),
          prompt: state.phase === 'vote' ? 'vote' : 'choice',
        };
        tx.update(gameRef, { [`state.nudges.${nudgeKey(actor.id, targetId)}`]: event });
        return false;
      });
      if (mustCommit) {
        const saved = await commitDeadline(roomId, me.id);
        if (saved.status === 500) throw new RequestError(saved.error ?? 'Could not advance the game.', 500);
        // If another transaction won or contention prevented a commit, give the
        // stored reveal's error rather than announcing a projected game over.
        const committed = saved.state ?? ((await gameRef.get()).get('state') as State | undefined);
        throw new RequestError(committed?.phase === 'game_over'
          ? 'There is no active phase to nudge in.' : 'That player is not waiting to act.', 400);
      }
      return { body: { ok: true }, status: 200 };
    }

    case 'act': {
      if (room.status !== 'playing') return { body: { error: 'No game in progress.' }, status: 400 };
      const move = {
        move: String(body.move ?? ''),
        playerId: typeof body.playerId === 'string' ? body.playerId : undefined,
        cardIdx: typeof body.cardIdx === 'number' ? body.cardIdx : undefined,
        approve: Boolean(body.approve),
        accept: Boolean(body.accept),
      };
      const saved = await mutateGame(roomId, me.id, (state, currentPlayers, actor, now) =>
        dispatch(state, actor.id, move, (id) => currentPlayers.find((p) => p.id === id)?.name ?? id, now),
      { move: move.move, clientVersion: body.clientVersion });
      if (saved.error) return { body: { error: saved.error }, status: saved.status ?? 400 };
      return { body: await refreshedSnapshot(room, me), status: 200 };
    }

    default:
      return { body: { error: `Unknown action: ${action}` }, status: 400 };
  }
}

const NOOP = '__noop__';

function resumedSeat() {
  return { afk: false, afk_marked_at: FieldValue.delete(), last_seen: FieldValue.serverTimestamp(), last_action: FieldValue.serverTimestamp() };
}

async function touchPlayer(me: PlayerRow, action: string) {
  if (action !== 'back' && Date.now() - me.last_seen < HEARTBEAT_MS) return;
  const ref = db.collection('zd_players').doc(me.id);
  // Only an explicit return or a successful game move takes a seat back.
  await ref.update(action === 'back' ? resumedSeat() : { last_seen: FieldValue.serverTimestamp() });
  if (action === 'back') me.afk = false;
}

function canManageBots(players: PlayerRow[], actor: PlayerRow, now = Date.now()) {
  if (actor.is_bot) return false;
  if (actor.is_host) return true;
  const host = players.find((p) => p.is_host);
  return !host || now - host.last_seen > HOST_DISCONNECTED_MS;
}

const nudgeKey = (fromId: string, targetId: string) => `${fromId}_${targetId}`;

function canNudgeTarget(state: State, fromId: string, target: PlayerRow, now: number) {
  return nudgeReady(now, Math.max(phaseStartedAt(state), target.last_action), state.nudges?.[nudgeKey(fromId, target.id)]?.at);
}

function canMarkAfk(state: State, p: PlayerRow, needed = actorsNeeded(state), now = Date.now()) {
  return !isBotDriven(p) && needed.includes(p.id) && (
    now - p.last_seen > AFK_DISCONNECTED_MS
    || now - Math.max(phaseStartedAt(state), p.last_action) >= AFK_IDLE_MS
  );
}

const phaseKey = (state: State) => `${state.phase}|${state.presidentId}|${state.chancellorId}|${state.failCount}|${state.patchCount}|${state.exploitCount}`;
type GameMutation = ActResult & { markAfkId?: string; status?: number };
type MutationOptions = { move?: string; clientVersion?: unknown; attempts?: number };

function isAborted(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false;
  return error.code === 10 || error.code === 'aborted';
}

async function runGameTransaction<T>(fn: (tx: Transaction) => Promise<T>, attempts: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.runTransaction(fn, { maxAttempts: 1 });
    } catch (error) {
      if (!isAborted(error) || attempt + 1 >= attempts) throw error;
      const scale = 1.5 ** attempt;
      const delay = randomInt(Math.ceil(15 * scale), Math.min(250, Math.ceil(60 * scale)) + 1);
      await new Promise<void>((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function mutateGame(
  roomId: string,
  actorId: string,
  fn: (state: State, players: PlayerRow[], actor: PlayerRow, now: number) => GameMutation,
  options: MutationOptions = {},
): Promise<{ error?: string; status?: number; state?: State }> {
  const saved = await saveGameMutation(roomId, actorId, fn, options);
  if (saved.state) {
    const { phase, winner } = saved.state;
    await emit(roomId, phase === 'game_over' ? 'game_over' : 'tick', winner ? { winner } : {});
  }
  return saved;
}

async function saveGameMutation(
  roomId: string,
  actorId: string,
  fn: (state: State, players: PlayerRow[], actor: PlayerRow, now: number) => GameMutation,
  { move, clientVersion, attempts = 6 }: MutationOptions,
): Promise<{ error?: string; status?: number; state?: State }> {
  try {
    // Every attempt re-reads game, room, roster and (if needed) wallets. All
    // writes are transactional; notifications and deadline coalescing are outside.
    return await runGameTransaction(async (tx) => {
      const ref = db.collection('zd_games').doc(roomId);
      const roomRef = db.collection('zd_rooms').doc(roomId);
      const [snap, room, rosterSnap] = await Promise.all([tx.get(ref), tx.get(roomRef), tx.get(roster(roomId))]);
      if (!snap.exists || room.data()?.status !== 'playing') return { error: 'No game in progress.' };
      let state = snap.get('state') as State;
      if (move !== undefined) requireTableClient(state.pace, clientVersion);
      if (state.phase === 'game_over') return { error: 'The game is already over.' };
      const players = readPlayers(rosterSnap, roomId);
      const actor = players.find((p) => p.id === actorId);
      if (!actor) return { error: 'You are not in this room.', status: 403 };
      const now = Date.now();
      const phaseBeforeAdvance = state.phase;
      const advanced = advanceTimedPhase(state, (id) => players.find((p) => p.id === id)?.name ?? id, now);
      const previousPhase = phaseKey(state);
      const callVoteRacedTimer = advanced && phaseBeforeAdvance === 'debate' && state.phase === 'vote'
        && move === 'call_vote' && actor.id === state.presidentId;
      // A stale/invalid action must not roll back a timed transition. Stage the
      // subsequent move separately in that case, committing it only on success.
      const next = advanced ? structuredClone(state) : state;
      const result = callVoteRacedTimer ? {} : (next.phase as State['phase']) === 'game_over'
        ? { error: 'The game is already over.' } : fn(next, players, actor, now);
      if (result.error && !advanced) return { error: result.error, status: result.status };
      if (!result.error) {
        state = next;
        if (phaseKey(state) !== previousPhase) state.phaseStartedAt = now;
      }
      const rewards = (state.phase as State['phase']) === 'game_over' ? await payOut(tx, players, state) : undefined;
      if (move !== undefined && !callVoteRacedTimer && !result.error) tx.update(db.collection('zd_players').doc(actorId), resumedSeat());
      if (result.markAfkId && !result.error) tx.update(db.collection('zd_players').doc(result.markAfkId), { afk: true, afk_marked_at: FieldValue.serverTimestamp() });
      if (rewards && state.winner) {
        const { history, winCount } = readRoomSettings(room.data()!);
        tx.update(roomRef, { status: 'finished', history: [...history, { winner: state.winner }].slice(-ROOM_HISTORY_LIMIT), winCount: winCount + 1 });
      }
      tx.update(ref, { state, ...(rewards ? { rewards } : {}), updated_at: FieldValue.serverTimestamp() });
      return { state, error: result.error, status: result.status };
    }, attempts);
  } catch (e) {
    if (e instanceof RequestError) throw e;
    if (isAborted(e)) {
      return { error: 'The table was busy — try that again.', status: 409 };
    }
    return { error: e instanceof Error ? e.message : 'Could not save the move.', status: 500 };
  }
}

async function refreshedSnapshot(room: RoomRow, me: PlayerRow, advance = true): Promise<Record<string, unknown>> {
  const [currentRoom, players] = await Promise.all([findRoomByCode(room.code), listPlayers(room.id)]);
  return buildSnapshot(currentRoom ?? { ...room, status: 'lobby' }, players, players.find((p) => p.id === me.id) ?? me, advance);
}

interface GameReward {
  newUnlocks: string[];
  newCaches: number;
  inviteReward: number;
}

/** Write wallet progress and credits in the same transaction as the terminal move. */
async function payOut(tx: Transaction, players: PlayerRow[], state: State): Promise<Record<string, GameReward>> {
  const participants = players.filter((p) => state.order.includes(p.id));
  const practiceTable = participants.some((p) => p.is_bot);
  const eligible = participants.filter((p) => !p.is_bot && p.wallet_id);
  const ids = [...new Set(eligible.map((p) => p.wallet_id!))];
  const wallets = new Map((await Promise.all(ids.map((id) => tx.get(walletRef(id))))).map((snap) => [snap.id, snap]));
  // An existing guest seat may finish after its wallet is claimed. Only its stored claim can redirect its rewards.
  const claimOf = (id: string) => {
    const claimedBy = legacyId(id) ? wallets.get(id)?.get('claimedBy') : undefined;
    return validUid(claimedBy) ? uidWalletId(claimedBy) : id;
  };
  async function readMissing(idsToRead: string[]) {
    const extra = await Promise.all([...new Set(idsToRead)].filter((id) => !wallets.has(id)).map((id) => tx.get(walletRef(id))));
    for (const snap of extra) wallets.set(snap.id, snap);
  }
  await readMissing(ids.map(claimOf));
  const paid = new Map<string, { player: PlayerRow; wallet: WalletRow }>();
  for (const player of eligible) {
    const id = claimOf(player.wallet_id!);
    const data = wallets.get(id)?.data();
    if (!data || (!legacyId(id) && (!validUid(data.uid) || id !== uidWalletId(data.uid)))) continue;
    // Previously seated duplicate wallets are paid once, preferring the actual account seat.
    if (!paid.has(id) || player.wallet_id === id) paid.set(id, { player, wallet: readWallet(id, data) });
  }
  const table = [...paid.values()].flatMap(({ player, wallet }) => wallet.uid ? [{ uid: wallet.uid, name: wallet.displayName || player.name }] : []);
  await readMissing([...paid.values()].flatMap(({ wallet }) => {
    const referrer = firstGameReferrer(wallet);
    return referrer ? [uidWalletId(referrer)] : [];
  }));

  const patches = new Map<string, number>();
  for (const hand of state.history ?? []) {
    if (hand.card !== 'white') continue;
    for (const id of new Set([hand.leadId, hand.archId])) patches.set(id, (patches.get(id) ?? 0) + 1);
  }
  const rewards: Record<string, GameReward> = {};
  const bonuses = new Map<string, number>();
  const inviteRewards = new Map<string, { to: string; noticeId: string; name: string }>();
  for (const [id, { player, wallet }] of paid) {
    const inviter = firstGameReferrer(wallet);
    if (!inviter) continue;
    const to = uidWalletId(inviter);
    if (wallets.get(to)?.get('uid') !== inviter) continue;
    bonuses.set(id, (bonuses.get(id) ?? 0) + INVITE_REWARD);
    bonuses.set(to, (bonuses.get(to) ?? 0) + INVITE_REWARD);
    inviteRewards.set(id, { to, noticeId: randomUUID(), name: wallet.displayName || player.name });
  }
  const updated_at = FieldValue.serverTimestamp();
  // All reads above; start writes only now.
  for (const [id, { player: p, wallet }] of paid) {
    const practice = practiceTable || Boolean(state.everAfk?.includes(p.id));
    const payout = practice ? BTC_PAYOUT.practice : BTC_PAYOUT.standard;
    const won = (state.winner === 'white') === (state.roles[p.id] === 'white');
    const { newUnlocks, newCaches, ...progress } = grantGameRewards(wallet, {
      won,
      wasRoot: state.roles[p.id] === 'root',
      revokedRoot: state.winReason === 'root_locked_out' && state.presidentId === p.id,
      patchesEnacted: patches.get(p.id) ?? 0,
      practice,
      players: state.order.length,
    });
    const invite = inviteRewards.get(id);
    grantWelcomeCache(wallet);
    rewards[p.id] = { newUnlocks, newCaches, inviteReward: invite ? INVITE_REWARD : 0 };
    if (newCaches) wallet.caches.encrypted += newCaches;
    tx.update(walletRef(id), {
      ...progress, caches: wallet.caches, welcomeCacheGranted: wallet.welcomeCacheGranted, welcomeCacheUnopened: wallet.welcomeCacheUnopened,
      btc: wallet.btc + (won ? payout.win : payout.loss) + (bonuses.get(id) ?? 0), updated_at,
      ...(wallet.uid ? { recentPlayers: recentPlayers(wallet.uid, table, wallet.recentPlayers ?? []) } : {}),
      ...(invite ? { inviteRewarded: true } : {}),
    });
    if (invite) tx.set(inviteNotices(invite.to).doc(invite.noticeId), { name: invite.name, amount: INVITE_REWARD, at: Date.now() });
  }
  for (const [id, amount] of bonuses) {
    if (!paid.has(id)) tx.update(walletRef(id), { btc: FieldValue.increment(amount), updated_at });
  }
  return rewards;
}

function randomBotLook(): Record<string, string> {
  const pick = (xs: string[]) => xs.length ? xs[randomInt(xs.length)] : 'none';
  const commons = (layer: Layer) => itemsByLayer(layer)
    .filter((item) => item.rarity === 'common' && !item.unlock && item.id !== 'none').map((item) => item.id);
  const sometimes = (layer: Layer, p: number) => (randomInt(100) < 100 * p ? pick(commons(layer)) : 'none');
  const body = pick(OPTION_FIELDS.body);
  return {
    base: pick(commons('base')),
    hair: pick(commons('hair')),
    head: sometimes('head', 0.35),
    eyes: sometimes('eyes', 0.5),
    outfit: pick(commons('outfit')),
    held: sometimes('held', 0.5),
    skin: pick(SKIN_TONES),
    hairTint: pick(HAIR_TINTS),
    outfitTint: pick(OUTFIT_TINTS),
    body,
    beard: body === 'm' && randomInt(100) < 40 ? pick(OPTION_FIELDS.beard) : 'none',
    beardTint: pick(HAIR_TINTS),
    eyeShape: pick(['default', 'happy', 'squint', 'side']),
    brows: pick(OPTION_FIELDS.brows),
    mouth: pick(['smile', 'default', 'twinkle', 'serious']),
    makeup: body === 'f' ? pick(['lashes', 'blush', 'none']) : 'none',
    earrings: randomInt(100) < 25 ? pick(OPTION_FIELDS.earrings) : 'none',
    age: pick(OPTION_FIELDS.age),
  };
}

// Concurrent polls in the same function instance can share a terminal commit.
// Across instances, the transactional room/game phase guard ensures exactly-once payouts.
const deadlineCommits = new Map<string, ReturnType<typeof mutateGame>>();
function commitDeadline(roomId: string, playerId: string) {
  const pending = deadlineCommits.get(roomId);
  if (pending) return pending;
  const commit = mutateGame(roomId, playerId, () => ({ error: NOOP }), { attempts: 1 })
    .finally(() => deadlineCommits.delete(roomId));
  deadlineCommits.set(roomId, commit);
  return commit;
}

async function buildSnapshot(room: RoomRow, players: PlayerRow[], me: PlayerRow, advance = true): Promise<Record<string, unknown>> {
  const gameSnap = room.status === 'lobby' ? undefined : await db.collection('zd_games').doc(room.id).get();
  const gameData = gameSnap?.data();
  const stored = gameData?.state as State | undefined;
  const now = Date.now();
  const state = stored && projectTimedPhase(stored, now);
  const deadline = stored && timedPhaseAt(stored);
  if (advance && room.status === 'playing' && deadline !== undefined && now >= deadline
      && (stored === state || state?.phase === 'game_over')) {
    // Pay out before exposing a terminal outcome (the players can close their
    // phones immediately). Legacy unprepared ballots also need a write to draw once.
    const saved = await commitDeadline(room.id, me.id);
    if (saved.status === 500) throw new RequestError(saved.error ?? 'Could not advance the game.', 500);
    // On contention, an uncommitted terminal reveal remains sealed. The
    // client sees the stored phase and polls again without SDK backoff.
    return refreshedSnapshot(room, me, false);
  }
  // If a terminal commit was contended, wait for a committed room/game pair
  // rather than exposing a result without rewards. Likewise keep a consistent
  // status if a finish committed between the separate room and game reads.
  const visible = room.status === 'playing' && state?.phase === 'game_over' && stored !== state ? stored : state;
  const status = visible?.phase === 'game_over' ? 'finished' : room.status;
  const view = buildSnapshotView({ ...room, status }, players, me, now, visible, gameData?.rewards);
  return { ...view, rev: snapshotRev(view) };
}

function buildSnapshotView(
  room: RoomRow,
  players: PlayerRow[],
  me: PlayerRow,
  now: number,
  state?: State,
  rewards: Record<string, GameReward | string[]> = {},
): Record<string, unknown> {
  const status = room.status;

  const publicPlayers = players.map((p) => ({
    id: p.id,
    name: p.name,
    seat: p.seat,
    isHost: p.is_host,
    isBot: p.is_bot,
    afk: p.afk,
    alive: p.alive,
    equipped: p.equipped ?? {},
  }));

  const base: Record<string, unknown> = {
    status,
    code: room.code,
    theme: room.theme,
    ...((status === 'lobby' ? room.pace : state?.pace) === 'table' ? { minClient: TABLE_TALK_CLIENT_VERSION } : {}),
    players: publicPlayers,
    you: {
      id: me.id,
      isHost: me.is_host,
      alive: me.alive,
    },
  };
  if (room.latestEmote) {
    base.latestEmote = {
      from: room.latestEmote.from,
      emoji: room.latestEmote.emoji,
      at: room.latestEmote.at,
    };
  }

  if (status === 'lobby') {
    const balance = lobbyBalance(room, players.length);
    base.settings = {
      pace: room.pace, debateSeconds: room.debateSeconds, storyteller: room.storyteller, ...balance, ...deckBalance(room.exploitBonus),
      balanceSuggestion: me.is_host ? suggestBalance(room.history, room.winCount, room.balanceHandled, balance, room.exploitBonus) : null,
    };
    return base;
  }

  if (!state) return base;
  const alive = new Set(alivePlayers(state));
  const role = state.roles[me.id];

  const allies = knownAllies(state, me.id);

  const you: Record<string, unknown> = {
    ...(base.you as Record<string, unknown>),
    role,
    alive: alive.has(me.id),
    allies: allies.map((id) => ({ id, name: players.find((p) => p.id === id)?.name ?? id })),
    hasVoted: Boolean(state.votes && me.id in state.votes),
    afk: me.afk,
  };
  if (state.phase === 'game_over') {
    const reward = rewards[me.id];
    you.newUnlocks = Array.isArray(reward) ? reward : reward?.newUnlocks ?? [];
    you.newCaches = Array.isArray(reward) ? 0 : reward?.newCaches ?? 0;
    you.inviteReward = Array.isArray(reward) ? 0 : reward?.inviteReward ?? 0;
  }
  if (state.phase === 'legislate_president' && state.presidentId === me.id) {
    you.hand = state.hand;
  }
  if (state.phase === 'legislate_chancellor' && state.chancellorId === me.id) {
    you.hand = state.chancellorHand;
  }
  if (state.phase === 'veto_proposed' && state.chancellorId === me.id) {
    you.hand = state.chancellorHand;
  }
  if (state.phase === 'exec_peek' && state.presidentId === me.id) {
    you.willPeek = true;
  }
  if (state.lastInvestigation) {
    if (state.lastInvestigation.byId === me.id) {
      you.investigation = { targetId: state.lastInvestigation.targetId, role: state.lastInvestigation.side };
    }
    if (state.lastInvestigation.targetId === me.id) you.wasInvestigated = true;
  }
  if (state.sawCards && state.sawCards.byId === me.id) {
    you.sawCards = state.sawCards.cards;
  }

  const needed = actorsNeeded(state);
  const tableBotAt = tableBotReadyAt(state);
  const lead = tableBotAt === undefined ? undefined : players.find((p) => p.id === state.presidentId);
  const seatBotAt = lead && botSeatReadyAt(lead);
  const botReadyAt = tableBotAt !== undefined && seatBotAt !== undefined ? Math.max(tableBotAt, seatBotAt) : undefined;
  const canDriveBots = status === 'playing' && state.order.includes(me.id) && canManageBots(players, me, now);
  if (alive.has(me.id) && needed.includes(me.id)) {
    base.nudges = Object.values(state.nudges ?? {})
      .filter((event) => event.targetId === me.id && now - event.at < NUDGE_VISIBLE_MS && event.phaseStartedAt === phaseStartedAt(state))
      .sort((a, b) => a.at - b.at)
      .map(({ id, from, at, prompt }) => ({ id, from, at, prompt }));
  }
  const gameView = {
    story: state.story ?? null,
    narration: state.narration ?? [],
    waitingIds: needed,
    nudgeTargetIds: status === 'playing' && alive.has(me.id)
      ? players.filter((p) => p.id !== me.id && needed.includes(p.id) && !isBotDriven(p) && canNudgeTarget(state, me.id, p, now)).map((p) => p.id) : [],
    phase: state.phase,
    phaseStartedAt: phaseStartedAt(state),
    pace: state.pace ?? 'quick',
    phaseEndsAt: state.phaseEndsAt,
    serverNow: now,
    pendingTargetId: state.pendingTargetId,
    patchCount: state.patchCount,
    exploitCount: state.exploitCount,
    presidentId: state.presidentId,
    chancellorId: state.chancellorId,
    failCount: state.failCount,
    vetoUnlocked: vetoUnlocked(state.exploitCount),
    vetoRequested: state.vetoRequested,
    log: state.log.slice(-12),
    aliveIds: [...alive],
    deadIds: state.dead,
    termLimited: blacklist(state),
    investigatedIds: state.investigated ?? [],
    ...voteView(state),
    botReadyAt,
    botTurn: (tableBotAt === undefined || (botReadyAt !== undefined && now >= botReadyAt))
      && players.some((p) => needed.includes(p.id) && botReady(p, now)),
    canDriveBots,
    markAfkIds: canDriveBots ? players.filter((p) => p.id !== me.id && canMarkAfk(state, p, needed, now)).map((p) => p.id) : [],
    practice: players.some((p) => p.is_bot) || Boolean(state.everAfk?.includes(me.id)),
    winner: state.winner,
    winReason: state.winReason ?? null,
    startedAt: state.startedAt ?? null,
    reveal:
      state.phase === 'game_over'
        ? state.order.map((id) => ({ id, role: state.roles[id] }))
        : null,
  };

  return { ...base, players: publicPlayers.map((p) => ({ ...p, alive: alive.has(p.id) })), you, game: gameView };
}
