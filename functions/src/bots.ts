import { randomInt } from 'crypto';
/*
 * bots.ts — computer players. A bot decides only from what a human in
 * its seat could know: its role, its known allies, its own hand and checks,
 * and the public record of teams and enacted cards.
 */
import {
  type State,
  type Side,
  alivePlayers,
  blacklist,
  vetoUnlocked,
  knownAllies,
  phaseStartedAt,
  ROOT_ELECTION_EXPLOITS,
} from './rules';
import { type MoveInput, type ActResult, type NameLookup, dispatch } from './engine';

export function isBotDriven(seat: { is_bot: boolean; afk?: boolean }): boolean {
  return seat.is_bot || seat.afk === true;
}

export const AFK_GRACE_MS = 5_000;

export function botSeatReadyAt(seat: { is_bot: boolean; afk?: boolean; afk_marked_at: number }): number | undefined {
  return seat.is_bot ? 0 : seat.afk === true ? seat.afk_marked_at + AFK_GRACE_MS : undefined;
}

export function botReady(seat: { is_bot: boolean; afk?: boolean; afk_marked_at: number }, now: number): boolean {
  const readyAt = botSeatReadyAt(seat);
  return readyAt !== undefined && now >= readyAt;
}

const TABLE_BOT_DELAY_MS = 4_000;

export function tableBotReadyAt(state: State): number | undefined {
  const tableBeat = state.phase === 'debate' || state.phase === 'claims' || state.phase === 'last_words';
  return tableBeat ? phaseStartedAt(state) + TABLE_BOT_DELAY_MS : undefined;
}

export function actorsNeeded(state: State): string[] {
  switch (state.phase) {
    case 'vote_reveal':
    case 'game_over':
      return [];
    case 'vote':
      return alivePlayers(state).filter((id) => !(state.votes && id in state.votes));
    case 'legislate_chancellor':
      return state.chancellorId ? [state.chancellorId] : [];
    // Includes debate, claims and last_words: even during table talk, the Lead
    // is the only seat that can move on and is eligible for AFK takeover.
    default:
      return state.presidentId ? [state.presidentId] : [];
  }
}

interface Mind {
  me: string;
  black: boolean;
  root: boolean;
  allies: Set<string>;
  sus: (id: string) => number;
}

function mindOf(state: State, me: string): Mind {
  const role = state.roles[me];
  const allies = new Set(knownAllies(state, me));
  const notes = state.botNotes?.[me] ?? {};
  const scores = new Map<string, number>();
  for (const h of state.history ?? []) {
    const bad = h.card === 'black';
    scores.set(h.archId, (scores.get(h.archId) ?? 0) + (bad ? 2 : -1));
    scores.set(h.leadId, (scores.get(h.leadId) ?? 0) + (bad ? 1 : -0.5));
  }
  const noise = new Map(state.order.map((id) => [id, (randomInt(1_000_000) / 1_000_000) * 0.6]));
  return {
    me,
    // The Root without known allies plays like a cautious White Hat in public.
    black: role === 'black' || (role === 'root' && allies.size > 0),
    root: role === 'root',
    allies,
    sus: (id) => {
      if (id === me) return -99;
      if (notes[id]) return notes[id] === 'black' ? 50 : -50;
      return (scores.get(id) ?? 0) + (noise.get(id) ?? 0);
    },
  };
}

const chance = (p: number) => (randomInt(1_000_000) / 1_000_000) < p;
const byLeastSus = (m: Mind) => (a: string, b: string) => m.sus(a) - m.sus(b);
const pickRandom = <T,>(xs: T[]): T | undefined => xs.length ? xs[randomInt(xs.length)] : undefined;
const rootOf = (state: State) => state.order.find((id) => state.roles[id] === 'root');

// Fall back to an eligible seat if the strategy has no preferred target.
function targetMove(move: string, eligible: string[], preferred?: string): MoveInput | null {
  const playerId = preferred && eligible.includes(preferred) ? preferred : eligible[0];
  return playerId ? { move, playerId } : null;
}

function nominateFor(state: State, m: Mind, eligible: string[]): string | undefined {
  if (m.black) {
    const root = rootOf(state);
    if (state.exploitCount >= ROOT_ELECTION_EXPLOITS && root && m.allies.has(root) && eligible.includes(root)) return root;
    const cleanAllies = eligible.filter((id) => m.allies.has(id) && m.sus(id) <= 1.5);
    if (cleanAllies.length && chance(0.55)) return pickRandom(cleanAllies);
    const whites = eligible.filter((id) => !m.allies.has(id));
    if (whites.length) return whites.sort(byLeastSus(m))[0];
  }
  return [...eligible].sort(byLeastSus(m))[0];
}

function whiteApproves(state: State, m: Mind, lead: string, arch: string): boolean {
  if (m.sus(arch) >= 50 || m.sus(lead) >= 50) return false;
  const risk = m.sus(arch) + 0.5 * m.sus(lead);
  if (state.failCount >= 2 && risk <= 3) return true;
  if (state.exploitCount >= ROOT_ELECTION_EXPLOITS) return risk <= 0.3 && m.sus(arch) < 1.5;
  return risk <= 1.5;
}

function voteFor(state: State, m: Mind): boolean {
  const lead = state.presidentId!;
  const arch = state.chancellorId!;
  if (lead === m.me || arch === m.me) return true;
  if (m.black) {
    if (state.exploitCount >= ROOT_ELECTION_EXPLOITS && arch === rootOf(state)) return true;
    if (m.allies.has(lead) || m.allies.has(arch)) return !chance(0.1);
    return chance(0.15) ? !whiteApproves(state, m, lead, arch) : whiteApproves(state, m, lead, arch);
  }
  return whiteApproves(state, m, lead, arch);
}

// Early on, the Root sometimes plays a Patch to look trustworthy.
function playsDirty(state: State, m: Mind): boolean {
  if (m.root && state.exploitCount < 2) return chance(0.45);
  return chance(0.88);
}

function discardFor(state: State, m: Mind, hand: Side[]): number {
  const white = hand.indexOf('white');
  const black = hand.indexOf('black');
  if (m.black || m.root) {
    if (white >= 0 && playsDirty(state, m)) return white;
    return black >= 0 ? black : 0;
  }
  return black >= 0 ? black : 0;
}

function legislateFor(state: State, m: Mind, hand: Side[]): MoveInput {
  const white = hand.indexOf('white');
  const black = hand.indexOf('black');
  const dirty = m.black || m.root;
  if (!dirty && white < 0 && vetoUnlocked(state.exploitCount) && !state.vetoRequested) return { move: 'veto' };
  if (dirty) {
    if (black >= 0 && playsDirty(state, m)) return { move: 'enact', cardIdx: black };
    return { move: 'enact', cardIdx: white >= 0 ? white : 0 };
  }
  return { move: 'enact', cardIdx: white >= 0 ? white : 0 };
}

function decide(state: State, me: string): MoveInput | null {
  const m = mindOf(state, me);
  const pool = alivePlayers(state).filter((id) => id && id !== me);
  switch (state.phase) {
    case 'nominate': {
      const blocked = blacklist(state);
      const eligible = pool.filter((id) => !blocked.includes(id));
      return targetMove('nominate', eligible, nominateFor(state, m, eligible));
    }
    case 'debate':
      return { move: 'call_vote' };
    case 'claims':
      return { move: 'continue' };
    case 'last_words':
      return { move: 'confirm_execute' };
    case 'vote':
      return { move: 'vote', approve: voteFor(state, m) };
    case 'legislate_president':
      return { move: 'discard', cardIdx: discardFor(state, m, state.hand ?? []) };
    case 'legislate_chancellor':
      return legislateFor(state, m, state.chancellorHand ?? []);
    case 'veto_proposed': {
      // A White Hat can see the two cards they passed. If both are Exploits,
      // even chaos is preferable to enacting a guaranteed Exploit.
      const hand = state.chancellorHand;
      return { move: 'veto_decision', accept: !m.black && !m.root && !!hand?.length && !hand.includes('white') };
    }
    case 'exec_peek':
      return { move: 'peek' };
    case 'exec_investigate': {
      const open = pool.filter((id) => !state.investigated?.includes(id));
      const nonAllies = open.filter((id) => !m.allies.has(id));
      const preferred = m.black ? pickRandom(nonAllies) : [...open].sort((a, b) => m.sus(b) - m.sus(a))[0];
      return targetMove('investigate', open, preferred);
    }
    case 'exec_pick': {
      const allies = pool.filter((id) => m.allies.has(id));
      const preferred = m.black && allies.length ? pickRandom(allies) : [...pool].sort(byLeastSus(m))[0];
      return targetMove('pick', pool, preferred);
    }
    case 'exec_execute': {
      if (m.black) {
        const whites = pool.filter((id) => !m.allies.has(id) && id !== rootOf(state));
        return targetMove('execute', pool, [...(whites.length ? whites : pool)].sort(byLeastSus(m))[0]);
      }
      return targetMove('execute', pool, [...pool].sort((a, b) => m.sus(b) - m.sus(a))[0]);
    }
    default:
      return { move: 'none' };
  }
}

function remember(state: State, botId: string) {
  const inv = state.lastInvestigation;
  if (!inv || inv.byId !== botId) return;
  state.botNotes = { ...(state.botNotes ?? {}), [botId]: { ...(state.botNotes?.[botId] ?? {}), [inv.targetId]: inv.side } };
}

// Plays every bot move that is due right now (all bot votes together, otherwise one bot action).
export function runBotStep(
  state: State,
  isBot: (id: string) => boolean,
  nameOf: NameLookup,
  isAfkHuman: (id: string) => boolean = () => false,
  now = Date.now(),
): ActResult & { acted: number } {
  if (now < (tableBotReadyAt(state) ?? 0)) return { acted: 0 };
  const due = actorsNeeded(state).filter(isBot);
  const actors = state.phase === 'vote' ? due : due.slice(0, 1);
  let acted = 0;
  for (const id of actors) {
    if (state.phase === 'game_over') break;
    const move = decide(state, id);
    if (!move) return { error: 'No eligible target for this bot move.', acted };
    const res = dispatch(state, id, move, nameOf, now);
    if (res.error) return { ...res, acted };
    if (isAfkHuman(id) && !state.everAfk?.includes(id)) state.everAfk = [...(state.everAfk ?? []), id];
    remember(state, id);
    acted++;
  }
  return { acted };
}
