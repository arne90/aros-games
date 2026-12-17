/*
 * Zero Day game server — Firebase Cloud Function.
 * All game secrets live here. Clients receive only the information they
 * are allowed to see; the full state never leaves the server.
 */
import { createHash, randomInt, randomUUID } from 'crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import {
  type State,
  MIN_PLAYERS,
  MAX_PLAYERS,
  startGame,
  alivePlayers,
  blacklist,
  vetoUnlocked,
  knownAllies,
} from './rules';
import { type ActResult, dispatch } from './engine';
import { actorsNeeded, runBotStep } from './bots';
import type { Transaction } from 'firebase-admin/firestore';
import {
  type Stats, type Layer, type AchievementId, HAIR_TINTS, OUTFIT_TINTS, SKIN_TONES,
  OPTION_FIELDS, LAYERS, BTC_PAYOUT, getItem, itemsByLayer, sanitizeEquip, normalizeStats, grantGameRewards,
  CACHE_TIERS, CACHE_HISTORY_LIMIT, PITY_THRESHOLD, isCacheTier, isCacheItem, craftPriceOf, rollCache,
  type CacheHistoryEntry, type CacheInventory,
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
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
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
}

interface RoomRow {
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
  bytes: number;
  pity: number;
  history: CacheHistoryEntry[];
}

const BOT_NAMES = ['Ada', 'Grace', 'Linus', 'Margaret', 'Dennis', 'Ken', 'Barbara', 'Alan', 'Hedy', 'Guido', 'Radia', 'Bjarne', 'Katherine', 'Woz'];
const STARTER_ITEMS = ['generic', 'frontend', 'sysadmin', 'hipster', 'hoodie', 'short', 'none'];

async function getOrCreateWallet(walletId: string): Promise<WalletRow> {
  const ref = db.collection('zd_wallets').doc(walletId);
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) return readWallet(walletId, existing.data()!);
    const created = readWallet(walletId, { owned: STARTER_ITEMS });
    tx.set(ref, { ...created, updated_at: FieldValue.serverTimestamp() });
    return created;
  });
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function normalizeCacheHistory(raw: unknown): CacheHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-CACHE_HISTORY_LIMIT).filter((entry): entry is CacheHistoryEntry => {
    if (!entry || typeof entry !== 'object' || !isCacheTier(entry.tier)) return false;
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
    equipped: (data.equipped as Record<string, string>) ?? {},
    stats: normalizeStats(data.stats),
    achievements: Array.isArray(data.achievements) ? data.achievements as AchievementId[] : [],
    caches: {
      leaked: count(data.caches?.leaked), encrypted: count(data.caches?.encrypted),
      blackbox: count(data.caches?.blackbox), zeroday: count(data.caches?.zeroday),
    },
    bytes: count(data.bytes),
    pity: Math.min(count(data.pity), PITY_THRESHOLD - 1),
    history: normalizeCacheHistory(data.history),
  };
}

function walletView(wallet: WalletRow) {
  const { btc, owned, stats, achievements, caches, bytes, pity, history } = wallet;
  return { btc, owned, equipped: sanitizeEquip(wallet.equipped, new Set(owned)), stats, achievements,
    caches, bytes, pity, history, cacheTiers: CACHE_TIERS };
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

async function findRoomByCode(code: string): Promise<RoomRow | null> {
  const snap = await db.collection('zd_rooms').where('code', '==', code).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const data = doc.data();
  return {
    id: doc.id,
    code: String(data.code),
    theme: String(data.theme ?? 'terminal'),
    status: String(data.status ?? 'lobby'),
    latestEmote: data.latestEmote ?? null,
  };
}

async function listPlayers(roomId: string): Promise<PlayerRow[]> {
  const snap = await db.collection('zd_players').where('roomId', '==', roomId).get();
  const players = snap.docs.map((doc) => {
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
      equipped: (d.equipped as Record<string, string> | null) ?? {},
      is_bot: Boolean(d.is_bot),
    } satisfies PlayerRow;
  });
  players.sort((a, b) => a.seat - b.seat);
  return players;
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

    switch (action) {
      case 'create': {
        const name = cleanStr(body.name, 20) || 'Player';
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
        await roomRef.set({
          code,
          theme,
          status: 'lobby',
          created_at: FieldValue.serverTimestamp(),
        });

        const token = randomUUID();
        const tokenHash = hashToken(token);
        const walletId = cleanStr(body.walletId, 64);
        let equipped: Record<string, string> | undefined;
        if (walletId && /^[0-9a-f-]{36}$/i.test(walletId)) {
          const wallet = await getOrCreateWallet(walletId);
          equipped = sanitizeEquip(wallet.equipped, new Set(wallet.owned));
        }
        const playerRef = db.collection('zd_players').doc();
        await playerRef.set({
          roomId: roomRef.id,
          token_hash: tokenHash,
          name,
          seat: 0,
          is_host: true,
          alive: true,
          is_bot: false,
          wallet_id: walletId || null,
          equipped: equipped ?? {},
          last_seen: FieldValue.serverTimestamp(),
        });
        await emit(roomRef.id, 'lobby');
        sendJson(res as unknown as Res, { token, playerId: playerRef.id, code, theme });
        return;
      }

      case 'join': {
        const code = cleanStr(body.code, 5).toUpperCase();
        const name = cleanStr(body.name, 20) || 'Player';
        const room = await findRoomByCode(code);
        if (!room) {
          sendJson(res as unknown as Res, { error: 'Room not found — check the code.' }, 404);
          return;
        }
        if (room.status !== 'lobby') {
          sendJson(res as unknown as Res, { error: 'That game has already started.' }, 400);
          return;
        }
        const players = await listPlayers(room.id);
        if (players.length >= MAX_PLAYERS) {
          sendJson(res as unknown as Res, { error: 'This room is full.' }, 400);
          return;
        }
        if (players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
          sendJson(res as unknown as Res, { error: 'That name is taken in this room.' }, 400);
          return;
        }
        const seats = new Set(players.map((p) => p.seat));
        let seat = 0;
        while (seats.has(seat)) seat++;
        const token = randomUUID();
        const tokenHash = hashToken(token);
        const walletId = cleanStr(body.walletId, 64);
        let equipped: Record<string, string> | undefined;
        if (walletId && /^[0-9a-f-]{36}$/i.test(walletId)) {
          const wallet = await getOrCreateWallet(walletId);
          equipped = sanitizeEquip(wallet.equipped, new Set(wallet.owned));
        }
        const playerRef = db.collection('zd_players').doc();
        await playerRef.set({
          roomId: room.id,
          token_hash: tokenHash,
          name,
          seat,
          is_host: false,
          alive: true,
          is_bot: false,
          wallet_id: walletId || null,
          equipped: equipped ?? {},
          last_seen: FieldValue.serverTimestamp(),
        });
        await emit(room.id, 'lobby');
        sendJson(res as unknown as Res, { token, playerId: playerRef.id, code: room.code, theme: room.theme });
        return;
      }

      case 'wallet': {
        const walletId = cleanStr(body.walletId, 64);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          sendJson(res as unknown as Res, { error: 'Invalid wallet id.' }, 400);
          return;
        }
        const wallet = await getOrCreateWallet(walletId);
        sendJson(res as unknown as Res, walletView(wallet));
        return;
      }

      case 'buy': {
        const walletId = cleanStr(body.walletId, 64);
        const itemId = cleanStr(body.itemId, 40);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          sendJson(res as unknown as Res, { error: 'Invalid wallet id.' }, 400);
          return;
        }
        const item = getItem(itemId);
        if (!item) {
          sendJson(res as unknown as Res, { error: 'Unknown item.' }, 400);
          return;
        }
        if (item.unlock) {
          sendJson(res as unknown as Res, { error: 'That item is earned by an achievement and cannot be bought.' }, 400);
          return;
        }
        await getOrCreateWallet(walletId);
        const ref = db.collection('zd_wallets').doc(walletId);
        const result = await db.runTransaction(async (tx) => {
          const wallet = readWallet(walletId, (await tx.get(ref)).data()!);
          if (wallet.owned.includes(itemId) || item.price === 0) return { error: 'You already own this.' };
          if (wallet.btc < item.price) return { error: 'Not enough BTC.' };
          wallet.btc -= item.price;
          wallet.owned.push(itemId);
          tx.update(ref, { btc: wallet.btc, owned: wallet.owned, updated_at: FieldValue.serverTimestamp() });
          return walletView(wallet);
        });
        sendJson(res as unknown as Res, result, 'error' in result ? 400 : 200);
        return;
      }

      case 'buy_cache':
      case 'open_cache':
      case 'craft': {
        const walletId = cleanStr(body.walletId, 64);
        if (!/^[0-9a-f-]{36}$/i.test(walletId)) {
          sendJson(res as unknown as Res, { error: 'Invalid wallet id.' }, 400);
          return;
        }
        const tier = body.tier;
        const item = action === 'craft' ? getItem(cleanStr(body.itemId, 40)) : undefined;
        if (action === 'craft' ? !item || !isCacheItem(item) : !isCacheTier(tier)) {
          sendJson(res as unknown as Res, { error: action === 'craft' ? 'That item cannot be crafted.' : 'Unknown cache tier.' }, 400);
          return;
        }
        const ref = db.collection('zd_wallets').doc(walletId);
        const result = await db.runTransaction(async (tx) => {
          const wallet = readWallet(walletId, (await tx.get(ref)).data() ?? { owned: STARTER_ITEMS });
          const updated_at = FieldValue.serverTimestamp();
          if (item) {
            if (wallet.owned.includes(item.id)) return { error: 'You already own this.' };
            const price = craftPriceOf(item.rarity);
            if (wallet.bytes < price) return { error: 'Not enough Bytes.' };
            wallet.bytes -= price;
            wallet.owned.push(item.id);
            tx.update(ref, { bytes: wallet.bytes, owned: wallet.owned, updated_at });
            return walletView(wallet);
          }
          if (!isCacheTier(tier)) return { error: 'Unknown cache tier.' };
          if (action === 'buy_cache') {
            const { price } = CACHE_TIERS[tier];
            if (wallet.btc < price) return { error: 'Not enough BTC.' };
            wallet.btc -= price;
            wallet.caches[tier]++;
            tx.update(ref, { btc: wallet.btc, caches: wallet.caches, updated_at });
            return walletView(wallet);
          }
          if (wallet.caches[tier] < 1) return { error: 'You have no unopened caches of this tier.' };
          // Firestore may retry; the drop used by the committed attempt is the only one returned.
          const drop = rollCache(tier, new Set(wallet.owned), wallet.pity, randomInt);
          wallet.caches[tier]--;
          if (!drop.duplicate) wallet.owned.push(drop.itemId);
          wallet.bytes += drop.bytes;
          wallet.pity = drop.newPity;
          wallet.history = [...wallet.history, { ...drop, tier, at: Date.now() }].slice(-CACHE_HISTORY_LIMIT);
          const { caches, owned, bytes, pity, history } = wallet;
          tx.update(ref, { caches, owned, bytes, pity, history, updated_at });
          return { drop, wallet: walletView(wallet) };
        });
        sendJson(res as unknown as Res, result, 'error' in result ? 400 : 200);
        return;
      }

      case 'equip': {
        const walletId = cleanStr(body.walletId, 64);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          sendJson(res as unknown as Res, { error: 'Invalid wallet id.' }, 400);
          return;
        }
        await getOrCreateWallet(walletId);
        const ref = db.collection('zd_wallets').doc(walletId);
        const result = await db.runTransaction(async (tx) => {
          const wallet = readWallet(walletId, (await tx.get(ref)).data()!);
          const owned = new Set(wallet.owned);
          const raw = body.equip as Record<string, unknown> | undefined;
          const equipped = sanitizeEquip(raw, owned);
          for (const layer of LAYERS) {
            if (raw?.[layer] != null && raw[layer] !== equipped[layer]) {
              return { error: `You do not own that ${layer}.` };
            }
          }
          tx.update(ref, { equipped, updated_at: FieldValue.serverTimestamp() });
          return walletView({ ...wallet, equipped });
        });
        sendJson(res as unknown as Res, result, 'error' in result ? 400 : 200);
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
        const result = await handleAction(action, body, room, players, me);
        sendJson(res as unknown as Res, result.body, result.status);
        return;
      }
    }
  } catch (e) {
    sendJson(res as unknown as Res, { error: e instanceof Error ? e.message : 'Server error' }, 500);
  }
});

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
      return { body: await buildSnapshot(room, players, me), status: 200 };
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

    case 'add_bots': {
      if (!me.is_host || room.status !== 'lobby') {
        return { body: { error: 'Only the host can add bots, and only before the game starts.' }, status: 400 };
      }
      const want = Math.max(1, Math.min(Number(body.count) || 1, MAX_PLAYERS - players.length));
      if (players.length >= MAX_PLAYERS) return { body: { error: 'The room is full.' }, status: 400 };
      const taken = new Set(players.map((p) => p.name.toLowerCase()));
      const seats = new Set(players.map((p) => p.seat));
      const names = BOT_NAMES.filter((n) => !taken.has(n.toLowerCase())).sort(() => Math.random() - 0.5);
      const batch = db.batch();
      for (let i = 0; i < want && i < names.length; i++) {
        let seat = 0;
        while (seats.has(seat)) seat++;
        seats.add(seat);
        const ref = db.collection('zd_players').doc();
        batch.set(ref, {
          roomId,
          token_hash: hashToken(randomUUID()),
          name: names[i],
          seat,
          is_host: false,
          alive: true,
          is_bot: true,
          wallet_id: null,
          equipped: randomBotLook(),
          last_seen: FieldValue.serverTimestamp(),
        });
      }
      await batch.commit();
      await emit(roomId, 'lobby');
      return { body: { ok: true }, status: 200 };
    }

    case 'bots': {
      if (!me.is_host || room.status !== 'playing') {
        return { body: await buildSnapshot(room, players, me), status: 200 };
      }
      const botIds = new Set(players.filter((p) => p.is_bot).map((p) => p.id));
      const saved = await mutateGame(roomId, players, (state) => {
        const r = runBotStep(state, (id) => botIds.has(id), nameOf);
        if (r.error) return r;
        return r.acted ? {} : { error: NOOP };
      });
      if (saved.error === NOOP) return { body: await buildSnapshot(room, players, me), status: 200 };
      if (saved.error) return { body: { error: saved.error }, status: saved.status ?? 400 };
      return { body: await afterMove(room, players, me, saved.state!), status: 200 };
    }

    case 'kick': {
      if (!me.is_host || room.status !== 'lobby') {
        return { body: { error: 'Only the host can remove players, and only before the game starts.' }, status: 400 };
      }
      const targetId = String(body.playerId ?? '');
      if (targetId === me.id) return { body: { error: 'You cannot remove yourself.' }, status: 400 };
      const target = players.find((p) => p.id === targetId);
      if (target) {
        await db.collection('zd_players').doc(targetId).delete();
      }
      await emit(roomId, 'lobby');
      return { body: { ok: true }, status: 200 };
    }

    case 'start': {
      if (!me.is_host) return { body: { error: 'Only the host can start the game.' }, status: 400 };
      if (room.status !== 'lobby') return { body: { error: 'The game already started.' }, status: 400 };
      if (players.length < MIN_PLAYERS) {
        return { body: { error: `You need at least ${MIN_PLAYERS} players to start.` }, status: 400 };
      }
      const ids = players.map((p) => p.id);
      const state = startGame(ids);
      const roomRef = db.collection('zd_rooms').doc(roomId);
      const gameRef = db.collection('zd_games').doc(roomId);
      const started = await db.runTransaction(async (tx) => {
        if ((await tx.get(roomRef)).data()?.status !== 'lobby') return false;
        tx.set(gameRef, { roomId, state, updated_at: FieldValue.serverTimestamp() });
        tx.update(roomRef, { status: 'playing' });
        return true;
      });
      if (!started) return { body: { error: 'The game already started.' }, status: 400 };
      await emit(roomId, 'start');
      return { body: { ok: true }, status: 200 };
    }

    case 'abort': {
      if (!me.is_host) return { body: { error: 'Only the host can end the game.' }, status: 400 };
      const batch = db.batch();
      batch.update(db.collection('zd_rooms').doc(roomId), { status: 'lobby' });
      batch.delete(db.collection('zd_games').doc(roomId));
      for (const p of players) {
        batch.update(db.collection('zd_players').doc(p.id), { alive: true });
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
      await db.collection('zd_rooms').doc(roomId).update({ latestEmote });
      await emit(roomId, 'emote', { from: me.name, fromId: me.id, emoji });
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
      const saved = await mutateGame(roomId, players, (state) => dispatch(state, me.id, move, nameOf));
      if (saved.error) return { body: { error: saved.error }, status: saved.status ?? 400 };
      return { body: await afterMove(room, players, me, saved.state!), status: 200 };
    }

    default:
      return { body: { error: `Unknown action: ${action}` }, status: 400 };
  }
}

const NOOP = '__noop__';

async function mutateGame(
  roomId: string,
  players: PlayerRow[],
  fn: (state: State) => ActResult,
): Promise<{ error?: string; status?: number; state?: State }> {
  try {
    const outcome = await db.runTransaction(async (tx) => {
      const ref = db.collection('zd_games').doc(roomId);
      const snap = await tx.get(ref);
      if (!snap.exists) {
        return { error: 'No game in progress.' } as { error: string; state?: State };
      }
      const roomRef = db.collection('zd_rooms').doc(roomId);
      if ((await tx.get(roomRef)).data()?.status !== 'playing') return { error: 'No game in progress.' };
      if ((snap.data()!.state as State).phase === 'game_over') return { error: 'The game is already over.' };
      const state = snap.data()!.state as State;
      const result = fn(state);
      if (result.error) {
        return { error: result.error } as { error: string; state?: State };
      }
      const rewards = state.phase === 'game_over' ? await payOut(tx, players, state) : undefined;
      if (rewards) tx.update(roomRef, { status: 'finished' });
      tx.update(ref, {
        state,
        ...(rewards ? { rewards } : {}),
        updated_at: FieldValue.serverTimestamp(),
      });
      return { state } as { error?: string; state: State };
    });
    if (outcome.error) return { error: outcome.error };
    return { state: outcome.state };
  } catch (e) {
    if (e instanceof Error && /aborted|contention|failed-precondition/i.test(e.message)) {
      return { error: 'The table was busy — try that again.', status: 409 };
    }
    return { error: e instanceof Error ? e.message : 'Could not save the move.', status: 500 };
  }
}

async function afterMove(
  room: RoomRow,
  players: PlayerRow[],
  me: PlayerRow,
  state: State,
): Promise<Record<string, unknown>> {
  const roomId = room.id;
  const finished = state.phase === 'game_over';
  await emit(
    roomId,
    finished ? 'game_over' : 'tick',
    finished && state.winner ? { winner: state.winner } : {},
  );
  const currentRoom = await findRoomByCode(room.code);
  return buildSnapshot(currentRoom ?? { ...room, status: 'lobby' }, players, me);
}

interface GameReward {
  newUnlocks: string[];
  newCaches: number;
}

/** Write wallet progress and credits in the same transaction as the terminal move. */
async function payOut(tx: Transaction, players: PlayerRow[], state: State): Promise<Record<string, GameReward>> {
  const participants = players.filter((p) => state.order.includes(p.id));
  const practice = participants.some((p) => p.is_bot);
  const payout = practice ? BTC_PAYOUT.practice : BTC_PAYOUT.standard;
  const eligible = participants.filter((p) => !p.is_bot && p.wallet_id && /^[0-9a-f-]{36}$/i.test(p.wallet_id));
  const walletIds = [...new Set(eligible.map((p) => p.wallet_id!))];
  const refs = walletIds.map((id) => db.collection('zd_wallets').doc(id));
  const wallets = await Promise.all(refs.map((ref) => tx.get(ref)));
  const patches = new Map<string, number>();
  for (const hand of state.history ?? []) {
    if (hand.card !== 'white') continue;
    for (const id of new Set([hand.leadId, hand.archId])) patches.set(id, (patches.get(id) ?? 0) + 1);
  }
  const rewards: Record<string, GameReward> = {};
  for (const snap of wallets) {
    const data = snap.data();
    if (!data) continue;
    const p = eligible.find((entry) => entry.wallet_id === snap.id);
    if (!p) continue;
    // Legacy rooms can contain two seats sharing a wallet. Count the game once.
    const wallet = readWallet(snap.id, data);
    const won = (state.winner === 'white') === (state.roles[p.id] === 'white');
    const { newUnlocks, newCaches, ...progress } = grantGameRewards(wallet, {
      won,
      wasRoot: state.roles[p.id] === 'root',
      revokedRoot: state.winReason === 'root_locked_out' && state.presidentId === p.id,
      patchesEnacted: patches.get(p.id) ?? 0,
      practice,
      players: state.order.length,
    });
    rewards[p.id] = { newUnlocks, newCaches };
    if (newCaches) wallet.caches.encrypted += newCaches;
    tx.update(snap.ref, { ...progress, caches: wallet.caches, btc: wallet.btc + (won ? payout.win : payout.loss), updated_at: FieldValue.serverTimestamp() });
  }
  return rewards;
}

function randomBotLook(): Record<string, string> {
  const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)];
  const commons = (layer: Layer) => itemsByLayer(layer)
    .filter((item) => item.rarity === 'common' && !item.unlock && item.id !== 'none').map((item) => item.id);
  const sometimes = (layer: Layer, p: number) => (Math.random() < p ? pick(commons(layer)) : 'none');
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
    beard: body === 'm' && Math.random() < 0.4 ? pick(OPTION_FIELDS.beard) : 'none',
    beardTint: pick(HAIR_TINTS),
    eyeShape: pick(['default', 'happy', 'squint', 'side']),
    brows: pick(OPTION_FIELDS.brows),
    mouth: pick(['smile', 'default', 'twinkle', 'serious']),
    makeup: body === 'f' ? pick(['lashes', 'blush', 'none']) : 'none',
    earrings: Math.random() < 0.25 ? pick(OPTION_FIELDS.earrings) : 'none',
    age: pick(OPTION_FIELDS.age),
  };
}

async function buildSnapshot(
  room: RoomRow,
  players: PlayerRow[],
  me: PlayerRow,
): Promise<Record<string, unknown>> {
  const roomId = room.id;
  const status = room.status;

  const publicPlayers = players.map((p) => ({
    id: p.id,
    name: p.name,
    seat: p.seat,
    isHost: p.is_host,
    isBot: p.is_bot,
    alive: p.alive,
    equipped: p.equipped ?? {},
  }));

  const base: Record<string, unknown> = {
    status,
    code: room.code,
    theme: room.theme,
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

  if (status === 'lobby') return base;

  const gameSnap = await db.collection('zd_games').doc(roomId).get();
  if (!gameSnap.exists) return base;

  const state = gameSnap.data()!.state as State;
  const alive = new Set(alivePlayers(state));
  const role = state.roles[me.id];

  const allies = knownAllies(state, me.id);

  const you: Record<string, unknown> = {
    ...(base.you as Record<string, unknown>),
    role,
    allies: allies.map((id) => ({ id, name: players.find((p) => p.id === id)?.name ?? id })),
    hasVoted: Boolean(state.votes && me.id in state.votes),
  };
  if (state.phase === 'game_over') {
    const rewards = (gameSnap.data()!.rewards ?? {}) as Record<string, GameReward | string[]>;
    const reward = rewards[me.id];
    you.newUnlocks = Array.isArray(reward) ? reward : reward?.newUnlocks ?? [];
    you.newCaches = Array.isArray(reward) ? 0 : reward?.newCaches ?? 0;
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

  const gameView = {
    phase: state.phase,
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
    lastVotes: state.lastVotes ?? null,
    votedCount: state.votes ? Object.keys(state.votes).length : null,
    votedIds: state.phase === 'vote' ? Object.keys(state.votes ?? {}) : [],
    botTurn: actorsNeeded(state).some((id) => players.find((p) => p.id === id)?.is_bot),
    practice: players.some((p) => p.is_bot),
    winner: state.winner,
    winReason: state.winReason ?? null,
    startedAt: state.startedAt ?? null,
    reveal:
      state.phase === 'game_over'
        ? state.order.map((id) => ({ id, role: state.roles[id] }))
        : null,
  };

  return { ...base, you, game: gameView };
}
