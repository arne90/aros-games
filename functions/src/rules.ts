/*
 * rules.ts — game rules engine for "Zero Day".
 * Pure functions: no I/O, no secrets logged. Original theme and wording;
 * mechanics follow the classic hidden-role deduction loop.
 */
import { randomInt } from 'crypto';

export type Side = 'white' | 'black';
export type RoleKind = 'white' | 'black' | 'root';
export type WinReason = 'patches' | 'root_locked_out' | 'exploits' | 'root_elected';
export type Phase =
  | 'nominate'
  | 'vote'
  | 'legislate_president'
  | 'legislate_chancellor'
  | 'veto_proposed'
  | 'exec_investigate'
  | 'exec_peek'
  | 'exec_pick'
  | 'exec_execute'
  | 'game_over';

export interface State {
  deck: Side[];
  discard: Side[];
  patchCount: number;
  exploitCount: number;
  roles: Record<string, RoleKind>;
  order: string[]; // alive seating order at game start
  dead: string[];
  leadIdx: number;
  presidentId: string | null;
  chancellorId: string | null;
  lastPresidentId: string | null;
  lastChancellorId: string | null;
  phase: Phase;
  failCount: number;
  hand: Side[] | null; // president's hand
  chancellorHand: Side[] | null;
  vetoRequested: boolean;
  votes: Record<string, boolean> | null;
  lastVotes?: Record<string, boolean> | null; // public: how everyone voted on the latest team
  sawCards: { byId: string; cards: Side[] } | null; // peek result, shown only to the Lead who peeked
  lastInvestigation: { byId: string; targetId: string; side: Side } | null;
  investigated?: string[];
  pickedLeadId?: string | null;
  history?: { leadId: string; archId: string; card: Side }[]; // public record of elected teams and what they enacted
  botNotes?: Record<string, Record<string, Side>>; // background-check results a bot ran itself
  powerTarget?: string | null;
  winner: 'white' | 'black' | null;
  winReason: WinReason | null;
  startedAt: number;
  phaseStartedAt?: number;
  everAfk?: string[];
  log: string[];
}

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;

const ROLE_MIX: Record<number, { white: number; black: number }> = {
  5: { white: 3, black: 1 },
  6: { white: 4, black: 1 },
  7: { white: 4, black: 2 },
  8: { white: 5, black: 2 },
  9: { white: 5, black: 3 },
  10: { white: 6, black: 3 },
};

export const TOTAL_PATCH = 5;
export const TOTAL_EXPLOIT = 6;
export const DECK_PATCH = 6;
export const DECK_EXPLOIT = 11;

export function makeDeck(): Side[] {
  const deck: Side[] = [];
  for (let i = 0; i < DECK_EXPLOIT; i++) deck.push('black');
  for (let i = 0; i < DECK_PATCH; i++) deck.push('white');
  return shuffle(deck);
}

export function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function dealRoles(playerIds: string[]): Record<string, RoleKind> {
  const ids = shuffle(playerIds);
  const n = ids.length;
  const mix = ROLE_MIX[n];
  if (!mix) throw new Error(`unsupported player count: ${n}`);
  const kinds: RoleKind[] = [];
  for (let i = 0; i < mix.black; i++) kinds.push('black');
  kinds.push('root');
  while (kinds.length < n) kinds.push('white');
  const shuffledKinds = shuffle(kinds);
  const roles: Record<string, RoleKind> = {};
  ids.forEach((id, i) => {
    roles[id] = shuffledKinds[i];
  });
  return roles;
}

export function startGame(playerIds: string[]): State {
  if (playerIds.length < MIN_PLAYERS || playerIds.length > MAX_PLAYERS) {
    throw new Error(`need ${MIN_PLAYERS}-${MAX_PLAYERS} players`);
  }
  const leadIdx = randomInt(playerIds.length);
  return {
    deck: makeDeck(),
    discard: [],
    patchCount: 0,
    exploitCount: 0,
    roles: dealRoles(playerIds),
    order: [...playerIds],
    dead: [],
    leadIdx,
    presidentId: playerIds[leadIdx],
    chancellorId: null,
    lastPresidentId: null,
    lastChancellorId: null,
    phase: 'nominate',
    failCount: 0,
    hand: null,
    chancellorHand: null,
    vetoRequested: false,
    votes: null,
    sawCards: null,
    lastInvestigation: null,
    winner: null,
    winReason: null,
    startedAt: Date.now(),
    everAfk: [],
    log: ['Connection established. The first Team Lead takes the chair.'],
  };
}

// Who a player secretly knows: Black Hats see each other and the Root; the Root sees them only at 5-6 player tables.
export function knownAllies(state: State, id: string): string[] {
  const role = state.roles[id];
  const blackHats = state.order.filter((p) => state.roles[p] === 'black');
  const rootId = state.order.find((p) => state.roles[p] === 'root');
  if (role === 'black') return [...blackHats.filter((p) => p !== id), ...(rootId ? [rootId] : [])];
  if (role === 'root' && state.order.length <= 6) return blackHats;
  return [];
}

export function aliveCount(state: State): number {
  return state.order.filter((id) => !state.dead.includes(id)).length;
}

export function alivePlayers(state: State): string[] {
  return state.order.filter((id) => !state.dead.includes(id));
}

// Term limits: last president + last chancellor blocked; with <=5 alive,
// only the last chancellor is blocked.
export function blacklist(state: State): string[] {
  if (aliveCount(state) <= 5) {
    return state.lastChancellorId ? [state.lastChancellorId] : [];
  }
  const bl: string[] = [];
  if (state.lastPresidentId) bl.push(state.lastPresidentId);
  if (state.lastChancellorId) bl.push(state.lastChancellorId);
  return bl;
}

export const ROOT_ELECTION_EXPLOITS = 3;

export function powerForExploit(
  exploitNo: number,
  n: number
): 'investigate' | 'peek' | 'pick' | 'execute' | null {
  if (exploitNo === 4 || exploitNo === 5) return 'execute';
  if (n <= 6) {
    if (exploitNo === 3) return 'peek';
  } else if (n <= 8) {
    if (exploitNo === 2) return 'investigate';
    if (exploitNo === 3) return 'pick';
  } else {
    if (exploitNo === 1 || exploitNo === 2) return 'investigate';
    if (exploitNo === 3) return 'pick';
  }
  return null;
}

export function vetoUnlocked(exploitCount: number): boolean {
  return exploitCount >= 5;
}

export function nextLeadSeat(state: State, fromIdx: number): number {
  let idx = fromIdx;
  for (let i = 0; i < state.order.length; i++) {
    idx = (idx + 1) % state.order.length;
    if (!state.dead.includes(state.order[idx])) return idx;
  }
  return fromIdx;
}

export function log(state: State, msg: string) {
  state.log.push(msg);
  if (state.log.length > 60) state.log = state.log.slice(-60);
}
