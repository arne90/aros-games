/*
 * Zero Day / Black Hat game server — Firebase Cloud Function.
 * All game secrets live here. Clients receive only the information they
 * are allowed to see; the full state never leaves the server.
 */
import { createHash, randomUUID } from 'crypto';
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
  vetoUnlocked,
  knownAllies,
} from './rules';
import { type ActResult, setNameLookup, dispatch } from './engine';
import { actorsNeeded, runBotStep } from './bots';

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
  avatar: string;
  color: string;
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
}

const AVATARS = ['terminal', 'ghost', 'robot', 'spy', 'ninja', 'wig', 'skull', 'alien'];
const COLORS = ['emerald', 'cyan', 'amber', 'rose', 'violet', 'lime', 'sky', 'orange'];

const SHOP: Record<string, string[]> = {
  base: ['generic', 'frontend', 'backend', 'sysadmin', 'devops', 'sre', 'game', 'qa', 'data', 'crypto', 'legacy', 'indie', 'hipster', 'ai', 'tenx', 'basement'],
  hair: ['none', 'short', 'buzz', 'sidepart', 'widow', 'receding', 'professor', 'round', 'wavy', 'curly', 'shaggy', 'mullet', 'frizzle',
    'bob', 'blunt', 'shoulder', 'long', 'sleek', 'strand', 'waves', 'curls', 'afro', 'afroband', 'bun', 'locs', 'dread', 'flowers',
    'hijab', 'turban', 'mohawk'],
  head: ['none', 'beanie', 'cap', 'bandana', 'vr', 'headphones', 'crown', 'halo', 'catears', 'hardhat', 'propeller', 'fedora', 'wizard'],
  eyes: ['none', 'glasses', 'shades', 'visor', 'eyepatch', 'roundspecs', 'wayfarers', 'retro', 'monocle', 'pixel'],
  outfit: ['hoodie', 'scoop', 'vneck', 'overall', 'blazer', 'tshirt', 'flannel', 'labcoat', 'skulltee', 'turtleneck', 'vest', 'suit'],
  held: ['none', 'coffee', 'phone', 'energy', 'rubberduck', 'wrench', 'laptop', 'usb', 'pizza', 'floppy', 'boba', 'keyboard'],
};
const SHOP_PRICES: Record<string, number> = {
  generic: 0, frontend: 0, backend: 40, sysadmin: 0, devops: 80, sre: 80, game: 120,
  qa: 40, data: 60, crypto: 150, legacy: 100, indie: 60, hipster: 0, ai: 100, tenx: 200, basement: 0,
  none: 0, short: 0,
  buzz: 0, sidepart: 0, widow: 0, receding: 0, professor: 15, round: 0, wavy: 0, curly: 0, shaggy: 0, mullet: 20, frizzle: 10,
  bob: 0, blunt: 0, shoulder: 0, long: 0, sleek: 0, strand: 0, waves: 0, curls: 0, afro: 0, afroband: 10, bun: 0, locs: 0,
  dread: 20, flowers: 25, hijab: 0, turban: 0, mohawk: 25,
  beanie: 15, cap: 15, bandana: 20, vr: 60, headphones: 30, crown: 150, halo: 150,
  catears: 0, hardhat: 25, propeller: 40, fedora: 35, wizard: 90,
  glasses: 10, shades: 25, visor: 50, eyepatch: 35, roundspecs: 0, wayfarers: 20, retro: 30, monocle: 45, pixel: 80,
  hoodie: 0, scoop: 0, vneck: 0, overall: 15, blazer: 30, tshirt: 20, flannel: 20, labcoat: 60,
  skulltee: 0, turtleneck: 40, vest: 50, suit: 70,
  coffee: 10, phone: 15, energy: 25, rubberduck: 50, wrench: 40, laptop: 75,
  usb: 0, pizza: 15, floppy: 20, boba: 25, keyboard: 90,
};
const PAYOUT_WIN = 100;
const PAYOUT_LOSS = 25;
const PRACTICE_WIN = 10;
const PRACTICE_LOSS = 5;
const BOT_NAMES = ['Ada', 'Grace', 'Linus', 'Margaret', 'Dennis', 'Ken', 'Barbara', 'Alan', 'Hedy', 'Guido', 'Radia', 'Bjarne', 'Katherine', 'Woz'];
const FREE_ITEMS = new Set(Object.entries(SHOP_PRICES).filter(([, p]) => p === 0).map(([id]) => id));
const HAIR_TINTS = ['black', 'brown', 'blond', 'red', 'gray', 'blue', 'green', 'pink'];
const OUTFIT_TINTS = ['slate', 'emerald', 'navy', 'maroon', 'teal', 'charcoal', 'sand'];
const FACE_FIELDS: Record<string, string[]> = {
  beard: ['none', 'stubble', 'full', 'majestic', 'fancy', 'walrus'],
  beardTint: HAIR_TINTS,
  eyeShape: ['default', 'happy', 'squint', 'side', 'wink', 'surprised', 'closed', 'eyeRoll', 'hearts', 'winkWacky'],
  brows: ['defaultNatural', 'raisedExcitedNatural', 'flatNatural', 'upDownNatural', 'sadConcernedNatural', 'frownNatural', 'angryNatural'],
  mouth: ['smile', 'default', 'twinkle', 'serious', 'tongue', 'grimace', 'concerned', 'disbelief', 'eating'],
  makeup: ['none', 'lashes', 'blush', 'glam'],
  earrings: ['none', 'studs', 'hoops', 'pearls'],
  age: ['0', '1', '2', '3', '4'],
  body: ['m', 'f'],
};

function sanitizeEquip(raw: unknown, owned: Set<string>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const layer of Object.keys(SHOP)) {
    const val = String((raw as Record<string, unknown>)[layer] ?? 'none');
    if (SHOP[layer].includes(val) && (owned.has(val) || FREE_ITEMS.has(val))) {
      out[layer] = val;
    } else {
      out[layer] = layer === 'base' ? 'generic' : layer === 'outfit' ? 'hoodie' : layer === 'skin' ? 'tone2' : 'none';
    }
  }
  if (typeof (raw as Record<string, unknown>).skin === 'string' && /^tone[1-6]$/.test((raw as Record<string, unknown>).skin as string)) {
    out.skin = (raw as Record<string, unknown>).skin as string;
  }
  const hairTint = (raw as Record<string, unknown>).hairTint;
  if (typeof hairTint === 'string' && HAIR_TINTS.includes(hairTint)) {
    out.hairTint = hairTint;
  }
  const outfitTint = (raw as Record<string, unknown>).outfitTint;
  if (typeof outfitTint === 'string' && OUTFIT_TINTS.includes(outfitTint)) {
    out.outfitTint = outfitTint;
  }
  for (const [field, allowed] of Object.entries(FACE_FIELDS)) {
    const val = (raw as Record<string, unknown>)[field];
    if (typeof val === 'string' && allowed.includes(val)) out[field] = val;
  }
  return out;
}

async function getOrCreateWallet(walletId: string): Promise<WalletRow> {
  const ref = db.collection('zd_wallets').doc(walletId);
  const existing = await ref.get();
  if (existing.exists) {
    const data = existing.data()!;
    return {
      id: walletId,
      btc: Number(data.btc ?? 0),
      owned: Array.isArray(data.owned) ? data.owned as string[] : [],
      equipped: (data.equipped as Record<string, string>) ?? {},
    };
  }
  const created: WalletRow = {
    id: walletId,
    btc: 0,
    owned: ['generic', 'frontend', 'sysadmin', 'hipster', 'hoodie', 'short', 'none'],
    equipped: {},
  };
  await ref.set({
    ...created,
    updated_at: FieldValue.serverTimestamp(),
  });
  return created;
}

function cleanStr(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

function pickColor(existing: string[]): string {
  const free = COLORS.filter((c) => !existing.includes(c));
  if (free.length === 0) return COLORS[Math.floor(Math.random() * COLORS.length)];
  return free[Math.floor(Math.random() * free.length)];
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
      avatar: String(d.avatar ?? 'terminal'),
      color: String(d.color ?? 'emerald'),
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
        const avatar = AVATARS.includes(String(body.avatar)) ? String(body.avatar) : 'terminal';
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
          avatar,
          color: pickColor([]),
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
        const avatar = AVATARS.includes(String(body.avatar)) ? String(body.avatar) : 'ghost';
        const room = await findRoomByCode(code);
        if (!room) {
          sendJson(res as unknown as Res, { error: 'Room not found — check the code.' }, 404);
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
          avatar,
          color: pickColor(players.map((p) => p.color)),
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
        sendJson(res as unknown as Res, {
          btc: wallet.btc,
          owned: wallet.owned,
          equipped: sanitizeEquip(wallet.equipped, new Set(wallet.owned)),
        });
        return;
      }

      case 'buy': {
        const walletId = cleanStr(body.walletId, 64);
        const itemId = cleanStr(body.itemId, 40);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          sendJson(res as unknown as Res, { error: 'Invalid wallet id.' }, 400);
          return;
        }
        const price = SHOP_PRICES[itemId];
        if (price === undefined) {
          sendJson(res as unknown as Res, { error: 'Unknown item.' }, 400);
          return;
        }
        const wallet = await getOrCreateWallet(walletId);
        const owned = new Set(wallet.owned);
        if (owned.has(itemId) || FREE_ITEMS.has(itemId)) {
          sendJson(res as unknown as Res, { error: 'You already own this.' }, 400);
          return;
        }
        if (wallet.btc < price) {
          sendJson(res as unknown as Res, { error: 'Not enough BTC.' }, 400);
          return;
        }
        const newOwned = [...owned, itemId];
        const newBtc = wallet.btc - price;
        await db.collection('zd_wallets').doc(walletId).update({
          btc: newBtc,
          owned: newOwned,
          updated_at: FieldValue.serverTimestamp(),
        });
        sendJson(res as unknown as Res, {
          btc: newBtc,
          owned: newOwned,
          equipped: sanitizeEquip(wallet.equipped, new Set(newOwned)),
        });
        return;
      }

      case 'equip': {
        const walletId = cleanStr(body.walletId, 64);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          sendJson(res as unknown as Res, { error: 'Invalid wallet id.' }, 400);
          return;
        }
        const wallet = await getOrCreateWallet(walletId);
        const owned = new Set(wallet.owned);
        const equipped = sanitizeEquip(body.equip, owned);
        for (const [layer, val] of Object.entries(equipped)) {
          if (layer === 'skin' || layer === 'hairTint' || layer === 'outfitTint' || layer in FACE_FIELDS) continue;
          const raw = (body.equip as Record<string, string> | undefined)?.[layer];
          if (raw && raw !== val) {
            sendJson(res as unknown as Res, { error: `You do not own that ${layer}.` }, 400);
            return;
          }
          if (raw && !owned.has(raw) && !FREE_ITEMS.has(raw)) {
            sendJson(res as unknown as Res, { error: 'You do not own that item.' }, 400);
            return;
          }
        }
        await db.collection('zd_wallets').doc(walletId).update({
          equipped,
          updated_at: FieldValue.serverTimestamp(),
        });
        sendJson(res as unknown as Res, { btc: wallet.btc, owned: wallet.owned, equipped });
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
        await db.collection('zd_players').doc(me.id).update({
          last_seen: FieldValue.serverTimestamp(),
        });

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
      const usedColors = players.map((p) => p.color);
      const batch = db.batch();
      for (let i = 0; i < want && i < names.length; i++) {
        let seat = 0;
        while (seats.has(seat)) seat++;
        seats.add(seat);
        const color = pickColor(usedColors);
        usedColors.push(color);
        const ref = db.collection('zd_players').doc();
        batch.set(ref, {
          roomId,
          token_hash: hashToken(randomUUID()),
          name: names[i],
          avatar: 'robot',
          color,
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
      setNameLookup(nameOf);
      const saved = await mutateGame(roomId, (state) => {
        const r = runBotStep(state, (id) => botIds.has(id));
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
      await db.collection('zd_games').doc(roomId).set({
        roomId,
        state,
        updated_at: FieldValue.serverTimestamp(),
      });
      await db.collection('zd_rooms').doc(roomId).update({ status: 'playing' });
      await emit(roomId, 'start');
      return { body: { ok: true }, status: 200 };
    }

    case 'abort': {
      if (!me.is_host) return { body: { error: 'Only the host can end the game.' }, status: 400 };
      await db.collection('zd_games').doc(roomId).delete().catch(() => undefined);
      await db.collection('zd_rooms').doc(roomId).update({ status: 'lobby' });
      const batch = db.batch();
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

    case 'nudge': {
      const targetId = String(body.playerId ?? '');
      await emit(roomId, 'nudge', { from: me.name, fromId: me.id, to: targetId });
      return { body: { ok: true }, status: 200 };
    }

    case 'act': {
      if (room.status !== 'playing') return { body: { error: 'No game in progress.' }, status: 400 };
      setNameLookup(nameOf);
      const move = {
        move: String(body.move ?? ''),
        playerId: typeof body.playerId === 'string' ? body.playerId : undefined,
        cardIdx: typeof body.cardIdx === 'number' ? body.cardIdx : undefined,
        approve: Boolean(body.approve),
        accept: Boolean(body.accept),
      };
      const saved = await mutateGame(roomId, (state) => dispatch(state, me.id, move));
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
  fn: (state: State) => ActResult,
): Promise<{ error?: string; status?: number; state?: State }> {
  try {
    const outcome = await db.runTransaction(async (tx) => {
      const ref = db.collection('zd_games').doc(roomId);
      const snap = await tx.get(ref);
      if (!snap.exists) {
        return { error: 'No game in progress.' } as { error: string; state?: State };
      }
      const state = snap.data()!.state as State;
      const result = fn(state);
      if (result.error) {
        return { error: result.error } as { error: string; state?: State };
      }
      tx.update(ref, {
        state,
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
  await db.collection('zd_rooms').doc(roomId).update({
    status: finished ? 'finished' : 'playing',
  });
  await emit(
    roomId,
    finished ? 'game_over' : 'tick',
    finished && state.winner ? { winner: state.winner } : {},
  );
  if (finished) await payOut(players, state);
  return buildSnapshot({ ...room, status: finished ? 'finished' : 'playing' }, players, me);
}

async function payOut(players: PlayerRow[], state: State) {
  const practice = players.some((p) => p.is_bot);
  for (const p of players) {
    if (!p.wallet_id || p.is_bot) continue;
    const won = (state.winner === 'white') === (state.roles[p.id] === 'white');
    const amount = practice ? (won ? PRACTICE_WIN : PRACTICE_LOSS) : won ? PAYOUT_WIN : PAYOUT_LOSS;
    const ref = db.collection('zd_wallets').doc(p.wallet_id);
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;
      const btc = Number(snap.data()!.btc ?? 0);
      tx.update(ref, {
        btc: btc + amount,
        updated_at: FieldValue.serverTimestamp(),
      });
    });
  }
}

function randomBotLook(): Record<string, string> {
  const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)];
  const sometimes = (layer: string, p: number) => (Math.random() < p ? pick(SHOP[layer].filter((v) => v !== 'none')) : 'none');
  const body = pick(FACE_FIELDS.body);
  return {
    base: pick(SHOP.base),
    hair: pick(SHOP.hair.filter((h) => h !== 'none')),
    head: sometimes('head', 0.35),
    eyes: sometimes('eyes', 0.5),
    outfit: pick(SHOP.outfit),
    held: sometimes('held', 0.5),
    skin: `tone${1 + Math.floor(Math.random() * 6)}`,
    hairTint: pick(HAIR_TINTS),
    outfitTint: pick(OUTFIT_TINTS),
    body,
    beard: body === 'm' && Math.random() < 0.4 ? pick(FACE_FIELDS.beard) : 'none',
    beardTint: pick(HAIR_TINTS),
    eyeShape: pick(['default', 'happy', 'squint', 'side']),
    brows: pick(FACE_FIELDS.brows),
    mouth: pick(['smile', 'default', 'twinkle', 'serious']),
    makeup: body === 'f' ? pick(['lashes', 'blush', 'none']) : 'none',
    earrings: Math.random() < 0.25 ? pick(FACE_FIELDS.earrings) : 'none',
    age: pick(FACE_FIELDS.age),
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
    avatar: p.avatar,
    color: p.color,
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
    termLimited: termLimitedFor(state),
    investigatedIds: state.investigated ?? [],
    lastVotes: state.lastVotes ?? null,
    votedCount: state.votes ? Object.keys(state.votes).length : null,
    botTurn: actorsNeeded(state).some((id) => players.find((p) => p.id === id)?.is_bot),
    practice: players.some((p) => p.is_bot),
    winner: state.winner,
    reveal:
      state.phase === 'game_over'
        ? state.order.map((id) => ({ id, role: state.roles[id] }))
        : null,
  };

  return { ...base, you, game: gameView };
}

function termLimitedFor(state: State): string[] {
  const bl: string[] = [];
  if (alivePlayers(state).length <= 5) {
    if (state.lastChancellorId) bl.push(state.lastChancellorId);
  } else {
    if (state.lastPresidentId) bl.push(state.lastPresidentId);
    if (state.lastChancellorId) bl.push(state.lastChancellorId);
  }
  return bl;
}
