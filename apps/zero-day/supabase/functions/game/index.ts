/*
 * "Black Hat" game server — Supabase Edge Function.
 * All game secrets live here. Clients receive only the information they
 * are allowed to see; the full state never leaves the server.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import {
  type State,
  MIN_PLAYERS,
  MAX_PLAYERS,
  startGame,
  alivePlayers,
  vetoUnlocked,
  knownAllies,
} from './rules.ts';
import { type ActResult, setNameLookup, dispatch } from './engine.ts';
import { actorsNeeded, runBotStep } from './bots.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function makeCode(): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

async function hashToken(token: string): Promise<string> {
  const data = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

const AVATARS = ['terminal', 'ghost', 'robot', 'spy', 'ninja', 'wig', 'skull', 'alien'];
const COLORS = ['emerald', 'cyan', 'amber', 'rose', 'violet', 'lime', 'sky', 'orange'];

// Whitelist of valid cosmetic items per layer (mirrors the client catalog).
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
// Games with bots pay a token amount so practice can't be farmed for BTC.
const PRACTICE_WIN = 10;
const PRACTICE_LOSS = 5;
const BOT_NAMES = ['Ada', 'Grace', 'Linus', 'Margaret', 'Dennis', 'Ken', 'Barbara', 'Alan', 'Hedy', 'Guido', 'Radia', 'Bjarne', 'Katherine', 'Woz'];
const FREE_ITEMS = new Set(Object.entries(SHOP_PRICES).filter(([, p]) => p === 0).map(([id]) => id));
// Free palette tints — customization, not shop items.
const HAIR_TINTS = ['black', 'brown', 'blond', 'red', 'gray', 'blue', 'green', 'pink'];
const OUTFIT_TINTS = ['slate', 'emerald', 'navy', 'maroon', 'teal', 'charcoal', 'sand'];
// Free face customization — not shop items.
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

async function getOrCreateWallet(walletId: string) {
  const { data: existing } = await supabase
    .from('wallets')
    .select()
    .eq('id', walletId)
    .maybeSingle();
  if (existing) return existing;
  const { data: created, error } = await supabase
    .from('wallets')
    .insert({ id: walletId, btc: 0, owned: ['generic', 'frontend', 'sysadmin', 'hipster', 'hoodie', 'short', 'none'], equipped: {} })
    .select()
    .single();
  if (error) throw new Error('Could not create wallet');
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
  await supabase.from('events').insert({ room_id: roomId, kind, payload });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? '');

    switch (action) {
      case 'create': {
        const name = cleanStr(body.name, 20) || 'Player';
        const avatar = AVATARS.includes(body.avatar) ? body.avatar : 'terminal';
        let code = makeCode();
        for (let attempt = 0; attempt < 5; attempt++) {
          const { data: existing } = await supabase
            .from('rooms')
            .select('id')
            .eq('code', code)
            .maybeSingle();
          if (!existing) break;
          code = makeCode();
        }
        const theme = ['terminal', 'grid', 'server', 'noir'].includes(body.theme)
          ? body.theme
          : 'terminal';
        const { data: room, error: roomErr } = await supabase
          .from('rooms')
          .insert({ code, theme })
          .select()
          .single();
        if (roomErr) return json({ error: 'Could not create room' }, 500);

        const token = crypto.randomUUID();
        const tokenHash = await hashToken(token);
        const walletId = cleanStr(body.walletId, 64);
        let equipped: Record<string, string> | undefined;
        if (walletId && /^[0-9a-f-]{36}$/i.test(walletId)) {
          const wallet = await getOrCreateWallet(walletId);
          equipped = sanitizeEquip(wallet.equipped, new Set(wallet.owned as string[]));
        }
        const { data: player, error: playerErr } = await supabase
          .from('players')
          .insert({
            room_id: room.id,
            token_hash: tokenHash,
            name,
            avatar,
            color: pickColor([]),
            seat: 0,
            is_host: true,
            wallet_id: walletId || null,
            equipped: equipped ?? {},
          })
          .select()
          .single();
        if (playerErr) return json({ error: 'Could not join room' }, 500);
        await emit(room.id, 'lobby');
        return json({ token, playerId: player.id, code, theme });
      }

      case 'join': {
        const code = cleanStr(body.code, 5).toUpperCase();
        const name = cleanStr(body.name, 20) || 'Player';
        const avatar = AVATARS.includes(body.avatar) ? body.avatar : 'ghost';
        const { data: room } = await supabase
          .from('rooms')
          .select()
          .eq('code', code)
          .maybeSingle();
        if (!room) return json({ error: 'Room not found — check the code.' }, 404);
        const { data: players } = await supabase
          .from('players')
          .select()
          .eq('room_id', room.id)
          .order('seat');
        if (!players || players.length >= MAX_PLAYERS) {
          return json({ error: 'This room is full.' }, 400);
        }
        if (players.some((p: PlayerRow) => p.name.toLowerCase() === name.toLowerCase())) {
          return json({ error: 'That name is taken in this room.' }, 400);
        }
        const seats = new Set(players.map((p: PlayerRow) => p.seat));
        let seat = 0;
        while (seats.has(seat)) seat++;
        const token = crypto.randomUUID();
        const tokenHash = await hashToken(token);
        const walletId = cleanStr(body.walletId, 64);
        let equipped: Record<string, string> | undefined;
        if (walletId && /^[0-9a-f-]{36}$/i.test(walletId)) {
          const wallet = await getOrCreateWallet(walletId);
          equipped = sanitizeEquip(wallet.equipped, new Set(wallet.owned as string[]));
        }
        const { data: player, error: pErr } = await supabase
          .from('players')
          .insert({
            room_id: room.id,
            token_hash: tokenHash,
            name,
            avatar,
            color: pickColor(players.map((p: PlayerRow) => p.color)),
            seat,
            wallet_id: walletId || null,
            equipped: equipped ?? {},
          })
          .select()
          .single();
        if (pErr) return json({ error: 'Could not join room' }, 500);
        await emit(room.id, 'lobby');
        return json({ token, playerId: player.id, code: room.code, theme: room.theme });
      }

      // Wallet actions are room-independent: they only need the wallet id.
      case 'wallet': {
        const walletId = cleanStr(body.walletId, 64);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          return json({ error: 'Invalid wallet id.' }, 400);
        }
        const wallet = await getOrCreateWallet(walletId);
        return json({
          btc: wallet.btc,
          owned: wallet.owned,
          equipped: sanitizeEquip(wallet.equipped, new Set(wallet.owned as string[])),
        });
      }

      case 'buy': {
        const walletId = cleanStr(body.walletId, 64);
        const itemId = cleanStr(body.itemId, 40);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          return json({ error: 'Invalid wallet id.' }, 400);
        }
        const price = SHOP_PRICES[itemId];
        if (price === undefined) return json({ error: 'Unknown item.' }, 400);
        const wallet = await getOrCreateWallet(walletId);
        const owned = new Set(wallet.owned as string[]);
        if (owned.has(itemId) || FREE_ITEMS.has(itemId)) {
          return json({ error: 'You already own this.' }, 400);
        }
        if (wallet.btc < price) return json({ error: 'Not enough BTC.' }, 400);
        const newOwned = [...owned, itemId];
        const { error: upErr } = await supabase
          .from('wallets')
          .update({ btc: wallet.btc - price, owned: newOwned, updated_at: new Date().toISOString() })
          .eq('id', walletId);
        if (upErr) return json({ error: 'Purchase failed.' }, 500);
        return json({ btc: wallet.btc - price, owned: newOwned, equipped: sanitizeEquip(wallet.equipped, new Set(newOwned)) });
      }

      case 'equip': {
        const walletId = cleanStr(body.walletId, 64);
        if (!walletId || !/^[0-9a-f-]{36}$/i.test(walletId)) {
          return json({ error: 'Invalid wallet id.' }, 400);
        }
        const wallet = await getOrCreateWallet(walletId);
        const owned = new Set(wallet.owned as string[]);
        const equipped = sanitizeEquip(body.equip, owned);
        // reject equipping items not owned (unless free)
        for (const [layer, val] of Object.entries(equipped)) {
          if (layer === 'skin' || layer === 'hairTint' || layer === 'outfitTint' || layer in FACE_FIELDS) continue; // free customization, not shop items
          const raw = (body.equip as Record<string, string> | undefined)?.[layer];
          if (raw && raw !== val) return json({ error: `You do not own that ${layer}.` }, 400);
          if (raw && !owned.has(raw) && !FREE_ITEMS.has(raw)) {
            return json({ error: 'You do not own that item.' }, 400);
          }
        }
        const { error: upErr } = await supabase
          .from('wallets')
          .update({ equipped, updated_at: new Date().toISOString() })
          .eq('id', walletId);
        if (upErr) return json({ error: 'Could not save your look.' }, 500);
        return json({ btc: wallet.btc, owned: wallet.owned, equipped });
      }

      default: {
        // Every remaining action requires a valid player token.
        const code = cleanStr(body.code, 5).toUpperCase();
        const token = cleanStr(body.token, 64);
        if (!code || !token) return json({ error: 'Missing credentials' }, 401);
        const tokenHash = await hashToken(token);
        const { data: room } = await supabase
          .from('rooms')
          .select()
          .eq('code', code)
          .maybeSingle();
        if (!room) return json({ error: 'Room not found.' }, 404);
        const { data: players } = await supabase
          .from('players')
          .select()
          .eq('room_id', room.id)
          .order('seat');
        const me = (players ?? []).find((p: PlayerRow) => p.token_hash === tokenHash);
        if (!me) return json({ error: 'You are not in this room.' }, 403);
        await supabase
          .from('players')
          .update({ last_seen: new Date().toISOString() })
          .eq('id', me.id);

        const result = await handleAction(action, body, room, players as PlayerRow[], me);
        return result;
      }
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Server error' }, 500);
  }
});

async function handleAction(
  action: string,
  body: Record<string, unknown>,
  room: Record<string, unknown>,
  players: PlayerRow[],
  me: PlayerRow,
): Promise<Response> {
  const roomId = room.id as string;
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;

  switch (action) {
    case 'snapshot': {
      return json(await buildSnapshot(room, players, me));
    }

    case 'lobby': {
      // Host settings: theme change.
      if (me.is_host && typeof body.theme === 'string') {
        const theme = body.theme;
        if (['terminal', 'grid', 'server', 'noir'].includes(theme) && theme !== room.theme) {
          await supabase.from('rooms').update({ theme }).eq('id', roomId);
          await emit(roomId, 'lobby');
        }
      }
      return json(await buildSnapshot(room, players, me));
    }

    case 'leave': {
      const humans = players.filter((p) => p.id !== me.id && !p.is_bot);
      if (humans.length === 0) {
        await supabase.from('rooms').delete().eq('id', roomId);
        return json({ ok: true, roomClosed: true });
      }
      if (room.status === 'playing') {
        return json({ error: 'You cannot leave mid-game. The host can end the game.' }, 400);
      }
      await supabase.from('players').delete().eq('id', me.id);
      if (me.is_host) {
        await supabase.from('players').update({ is_host: true }).eq('id', humans[0].id);
      }
      await emit(roomId, 'lobby');
      return json({ ok: true });
    }

    case 'add_bots': {
      if (!me.is_host || room.status !== 'lobby') {
        return json({ error: 'Only the host can add bots, and only before the game starts.' }, 400);
      }
      const want = Math.max(1, Math.min(Number(body.count) || 1, MAX_PLAYERS - players.length));
      if (players.length >= MAX_PLAYERS) return json({ error: 'The room is full.' }, 400);
      const taken = new Set(players.map((p) => p.name.toLowerCase()));
      const seats = new Set(players.map((p) => p.seat));
      const names = BOT_NAMES.filter((n) => !taken.has(n.toLowerCase())).sort(() => Math.random() - 0.5);
      const usedColors = players.map((p) => p.color);
      const rows = [];
      for (let i = 0; i < want && i < names.length; i++) {
        let seat = 0;
        while (seats.has(seat)) seat++;
        seats.add(seat);
        const color = pickColor(usedColors);
        usedColors.push(color);
        rows.push({
          room_id: roomId,
          token_hash: await hashToken(crypto.randomUUID()),
          name: names[i],
          avatar: 'robot',
          color,
          seat,
          is_bot: true,
          equipped: randomBotLook(),
        });
      }
      const { error: bErr } = await supabase.from('players').insert(rows);
      if (bErr) return json({ error: 'Could not add bots.' }, 500);
      await emit(roomId, 'lobby');
      return json({ ok: true });
    }

    case 'bots': {
      if (!me.is_host || room.status !== 'playing') return json(await buildSnapshot(room, players, me));
      const botIds = new Set(players.filter((p) => p.is_bot).map((p) => p.id));
      setNameLookup(nameOf);
      const saved = await mutateGame(roomId, (state) => {
        const r = runBotStep(state, (id) => botIds.has(id));
        if (r.error) return r;
        return r.acted ? {} : { error: NOOP };
      });
      if (saved.error === NOOP) return json(await buildSnapshot(room, players, me));
      if (saved.error) return json({ error: saved.error }, saved.status ?? 400);
      return json(await afterMove(room, players, me, saved.state!));
    }

    case 'kick': {
      if (!me.is_host || room.status !== 'lobby') {
        return json({ error: 'Only the host can remove players, and only before the game starts.' }, 400);
      }
      const targetId = String(body.playerId ?? '');
      if (targetId === me.id) return json({ error: 'You cannot remove yourself.' }, 400);
      await supabase.from('players').delete().eq('id', targetId).eq('room_id', roomId);
      await emit(roomId, 'lobby');
      return json({ ok: true });
    }

    case 'start': {
      if (!me.is_host) return json({ error: 'Only the host can start the game.' }, 400);
      if (room.status !== 'lobby') return json({ error: 'The game already started.' }, 400);
      if (players.length < MIN_PLAYERS) {
        return json({ error: `You need at least ${MIN_PLAYERS} players to start.` }, 400);
      }
      const ids = players.map((p) => p.id);
      const state = startGame(ids);
      const { error: gErr } = await supabase
        .from('games')
        .insert({ room_id: roomId, state });
      if (gErr) return json({ error: 'Could not start the game.' }, 500);
      await supabase.from('rooms').update({ status: 'playing' }).eq('id', roomId);
      await emit(roomId, 'start');
      return json({ ok: true });
    }

    case 'abort': {
      if (!me.is_host) return json({ error: 'Only the host can end the game.' }, 400);
      await supabase.from('games').delete().eq('room_id', roomId);
      await supabase.from('rooms').update({ status: 'lobby' }).eq('id', roomId);
      await supabase.from('players').update({ alive: true }).eq('room_id', roomId);
      await emit(roomId, 'lobby');
      return json({ ok: true });
    }

    case 'emote': {
      const WHITELIST = ['skull', 'party', 'thumbsup', 'fire', 'eyes', 'warning', 'laugh', 'shield'];
      const emoji = String(body.emoji ?? '');
      if (!WHITELIST.includes(emoji)) return json({ error: 'Unknown emote.' }, 400);
      await emit(roomId, 'emote', { from: me.name, fromId: me.id, emoji });
      return json({ ok: true });
    }

    case 'nudge': {
      const targetId = String(body.playerId ?? '');
      await emit(roomId, 'nudge', { from: me.name, fromId: me.id, to: targetId });
      return json({ ok: true });
    }

    case 'act': {
      if (room.status !== 'playing') return json({ error: 'No game in progress.' }, 400);
      setNameLookup(nameOf);
      const move = {
        move: String(body.move ?? ''),
        playerId: typeof body.playerId === 'string' ? body.playerId : undefined,
        cardIdx: typeof body.cardIdx === 'number' ? body.cardIdx : undefined,
        approve: Boolean(body.approve),
        accept: Boolean(body.accept),
      };
      const saved = await mutateGame(roomId, (state) => dispatch(state, me.id, move));
      if (saved.error) return json({ error: saved.error }, saved.status ?? 400);
      return json(await afterMove(room, players, me, saved.state!));
    }

    default:
      return json({ error: `Unknown action: ${action}` }, 400);
  }
}

const NOOP = '__noop__';

// Loads, mutates and saves the game with a compare-and-swap on updated_at, so a human
// move and a bot step landing at the same moment can't overwrite each other.
async function mutateGame(
  roomId: string,
  fn: (state: State) => ActResult,
): Promise<{ error?: string; status?: number; state?: State }> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: game } = await supabase
      .from('games')
      .select('id, state, updated_at')
      .eq('room_id', roomId)
      .maybeSingle();
    if (!game) return { error: 'No game in progress.' };
    const state = game.state as State;
    const result = fn(state);
    if (result.error) return { error: result.error };
    const { data: rows, error } = await supabase
      .from('games')
      .update({ state, updated_at: new Date().toISOString() })
      .eq('id', game.id)
      .eq('updated_at', game.updated_at)
      .select('id');
    if (error) return { error: 'Could not save the move.', status: 500 };
    if (rows && rows.length > 0) return { state };
  }
  return { error: 'The table was busy — try that again.', status: 409 };
}

async function afterMove(
  room: Record<string, unknown>,
  players: PlayerRow[],
  me: PlayerRow,
  state: State,
): Promise<Record<string, unknown>> {
  const roomId = room.id as string;
  const finished = state.phase === 'game_over';
  await supabase.from('rooms').update({ status: finished ? 'finished' : 'playing' }).eq('id', roomId);
  await emit(roomId, finished ? 'game_over' : 'tick', { winner: finished ? state.winner : undefined });
  if (finished) await payOut(players, state);
  return buildSnapshot({ ...room, status: finished ? 'finished' : 'playing' }, players, me);
}

// Runs once per game: only the request whose save moved the game into game_over gets here.
async function payOut(players: PlayerRow[], state: State) {
  const practice = players.some((p) => p.is_bot);
  for (const p of players) {
    if (!p.wallet_id || p.is_bot) continue;
    const won = (state.winner === 'white') === (state.roles[p.id] === 'white');
    const amount = practice ? (won ? PRACTICE_WIN : PRACTICE_LOSS) : won ? PAYOUT_WIN : PAYOUT_LOSS;
    const { data: wallet } = await supabase
      .from('wallets')
      .select('btc')
      .eq('id', p.wallet_id)
      .maybeSingle();
    if (!wallet) continue;
    await supabase
      .from('wallets')
      .update({ btc: wallet.btc + amount, updated_at: new Date().toISOString() })
      .eq('id', p.wallet_id);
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
  room: Record<string, unknown>,
  players: PlayerRow[],
  me: PlayerRow,
): Promise<Record<string, unknown>> {
  const roomId = room.id as string;
  const status = room.status as string;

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

  const base = {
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

  if (status === 'lobby') return base;

  const { data: game } = await supabase
    .from('games')
    .select()
    .eq('room_id', roomId)
    .maybeSingle();
  if (!game) return base;

  const state = game.state as State;
  const alive = new Set(alivePlayers(state));
  const role = state.roles[me.id];

  const allies = knownAllies(state, me.id);

  const you: Record<string, unknown> = {
    ...base.you,
    role,
    allies: allies.map((id) => ({ id, name: players.find((p) => p.id === id)?.name ?? id })),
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
    termLimited: termLimitedFor(state, players),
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

function termLimitedFor(state: State, players: PlayerRow[]): string[] {
  const bl: string[] = [];
  if (alivePlayers(state).length <= 5) {
    if (state.lastChancellorId) bl.push(state.lastChancellorId);
  } else {
    if (state.lastPresidentId) bl.push(state.lastPresidentId);
    if (state.lastChancellorId) bl.push(state.lastChancellorId);
  }
  return bl;
}
