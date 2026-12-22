/*
 * rules.ts — game rules engine for "Zero Day".
 * Pure functions: no I/O, no secrets logged. Original theme and wording;
 * mechanics follow the classic hidden-role deduction loop.
 */
import { randomInt } from 'crypto';

import { pickNarration, type NarratorMoment } from './stories';

export type Side = 'white' | 'black';
export type RoleKind = 'white' | 'black' | 'root';
export type WinReason = 'patches' | 'root_locked_out' | 'exploits' | 'root_elected';
export type Pace = 'table' | 'quick';
export type DebateSeconds = 0 | 30 | 60 | 90;

export const TABLE_TALK_CLIENT_VERSION = 2;

/** Cached clients cannot advance a table-talk game as Lead. Opt in on create. */
export function newRoomPace(clientVersion: unknown): Pace {
  return typeof clientVersion === 'number' && Number.isInteger(clientVersion) && clientVersion >= TABLE_TALK_CLIENT_VERSION
    ? 'table' : 'quick';
}

export const isPace = (value: unknown): value is Pace => value === 'table' || value === 'quick';
export const isDebateSeconds = (value: unknown): value is DebateSeconds => value === 0 || value === 30 || value === 60 || value === 90;

export type Phase =
  | 'nominate'
  | 'debate'
  | 'vote'
  | 'vote_reveal'
  | 'legislate_president'
  | 'legislate_chancellor'
  | 'veto_proposed'
  | 'claims'
  | 'exec_investigate'
  | 'exec_peek'
  | 'exec_pick'
  | 'exec_execute'
  | 'last_words'
  | 'game_over';

// Only fields resolveVote (including chaos) can modify. This is server-only.
export type BallotResolution = Pick<State,
  'phase' | 'log' | 'narration' | 'hand' | 'deck' | 'discard' | 'lastVotes' | 'votes' |
  'lastPresidentId' | 'lastChancellorId' | 'presidentId' | 'chancellorId' | 'leadIdx' |
  'failCount' | 'patchCount' | 'exploitCount' | 'winner' | 'winReason' |
  'lastInvestigation' | 'sawCards' | 'pickedLeadId' | 'powerTarget' | 'vetoRequested'
>;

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
  pace?: Pace; // Missing on games started before table-talk pacing; those stay quick.
  debateSeconds?: DebateSeconds;
  phaseEndsAt?: number; // Set only during timed debate.
  voteRevealAt?: number; // Pending or most recently resolved ballot's reveal time.
  pendingResolution?: BallotResolution;
  pendingTargetId?: string;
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
  story?: string | null;
  narration?: { id: number; text: string; at: number }[];
  nudges?: Record<string, NudgeEvent>;
  startedAt: number;
  phaseStartedAt?: number;
  everAfk?: string[];
  log: string[];
}

export const phaseStartedAt = (state: State) => state.phaseStartedAt ?? state.startedAt;

export interface NudgeEvent {
  id: string;
  from: string;
  targetId: string;
  at: number;
  phaseStartedAt: number;
  prompt: 'vote' | 'choice';
}

export const NUDGE_IDLE_MS = 20_000;
export const NUDGE_COOLDOWN_MS = 15_000;
export const NUDGE_VISIBLE_MS = 12_000;

export function nudgeReady(now: number, waitingSince: number, lastNudgeAt?: number): boolean {
  return now - waitingSince >= NUDGE_IDLE_MS && (lastNudgeAt === undefined || now - lastNudgeAt >= NUDGE_COOLDOWN_MS);
}

export type BlackBonus = -1 | 0 | 1;
export const isBlackBonus = (value: unknown): value is BlackBonus => value === -1 || value === 0 || value === 1;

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

export function teamBalance(playerCount: number, requestedBonus: BlackBonus = 0) {
  const mix = ROLE_MIX[playerCount];
  if (!mix) throw new Error(`need ${MIN_PLAYERS}-${MAX_PLAYERS} players`);
  const minBlackBonus = Math.max(-1, 1 - mix.black) as BlackBonus;
  // White must strictly outnumber the combined Black Hats and Root.
  const maxBlackBonus = Math.min(1, Math.floor((playerCount - 3) / 2) - mix.black) as BlackBonus;
  const blackBonus = Math.max(minBlackBonus, Math.min(maxBlackBonus, requestedBonus)) as BlackBonus;
  const black = mix.black + blackBonus;
  return { minBlackBonus, maxBlackBonus, blackBonus, teamCounts: { white: playerCount - black - 1, black, root: 1 } };
}

export const TOTAL_PATCH = 5;
export const TOTAL_EXPLOIT = 6;
export const DECK_PATCH = 6;
export const DECK_EXPLOIT = 11;
export const MIN_EXPLOIT_BONUS = -2;
export const MAX_EXPLOIT_BONUS = 2;
export type ExploitBonus = -2 | -1 | 0 | 1 | 2;

export function isExploitBonus(value: unknown): value is ExploitBonus {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_EXPLOIT_BONUS && value <= MAX_EXPLOIT_BONUS;
}

export function deckBalance(exploitBonus: ExploitBonus = 0) {
  return {
    exploitBonus,
    minExploitBonus: MIN_EXPLOIT_BONUS,
    maxExploitBonus: MAX_EXPLOIT_BONUS,
    deckCounts: { exploit: DECK_EXPLOIT + exploitBonus, patch: DECK_PATCH },
  };
}

export function suggestBalance(
  history: readonly { winner: Side }[], winCount: number, handled: number,
  balance: ReturnType<typeof teamBalance>, exploitBonus: ExploitBonus = 0,
) {
  const winner = history.at(-1)?.winner;
  if (!winner || history.length < 3 || winCount - handled < 3 || !history.slice(-3).every((game) => game.winner === winner)) return null;
  if (winner === 'black' && balance.blackBonus > balance.minBlackBonus) {
    const blackBonus = (balance.blackBonus - 1) as BlackBonus;
    return { id: `${winCount}:blackBonus:${blackBonus}`, winner, change: { blackBonus } };
  }
  const next = exploitBonus + (winner === 'white' ? 1 : -1);
  if (!isExploitBonus(next)) return null;
  return { id: `${winCount}:exploitBonus:${next}`, winner, change: { exploitBonus: next } };
}

export function makeDeck(exploitBonus: ExploitBonus = 0): Side[] {
  const deck: Side[] = [];
  const { deckCounts } = deckBalance(exploitBonus);
  for (let i = 0; i < deckCounts.exploit; i++) deck.push('black');
  for (let i = 0; i < deckCounts.patch; i++) deck.push('white');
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

function dealRoles(ids: string[], blackCount: number): Record<string, RoleKind> {
  const n = ids.length;
  const kinds: RoleKind[] = [];
  for (let i = 0; i < blackCount; i++) kinds.push('black');
  kinds.push('root');
  while (kinds.length < n) kinds.push('white');
  const shuffledKinds = shuffle(kinds);
  const roles: Record<string, RoleKind> = {};
  ids.forEach((id, i) => {
    roles[id] = shuffledKinds[i];
  });
  return roles;
}

export function startGame(
  playerIds: string[], blackBonus: BlackBonus = 0, story: string | null = null, exploitBonus: ExploitBonus = 0,
  { pace = 'quick', debateSeconds = 0 }: { pace?: Pace; debateSeconds?: DebateSeconds } = {},
): State {
  const { teamCounts } = teamBalance(playerIds.length, blackBonus);
  const leadIdx = randomInt(playerIds.length);
  const startedAt = Date.now();
  return {
    deck: makeDeck(exploitBonus),
    discard: [],
    patchCount: 0,
    exploitCount: 0,
    roles: dealRoles(playerIds, teamCounts.black),
    order: [...playerIds],
    dead: [],
    leadIdx,
    presidentId: playerIds[leadIdx],
    chancellorId: null,
    lastPresidentId: null,
    lastChancellorId: null,
    phase: 'nominate',
    pace,
    debateSeconds,
    failCount: 0,
    hand: null,
    chancellorHand: null,
    vetoRequested: false,
    votes: null,
    sawCards: null,
    lastInvestigation: null,
    winner: null,
    winReason: null,
    story,
    startedAt,
    phaseStartedAt: startedAt,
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

export function narrate(state: State, moment: NarratorMoment) {
  if (!state.story) return;
  const text = pickNarration(moment);
  const recent = state.narration ?? [];
  state.narration = [...recent, { id: (recent.at(-1)?.id ?? 0) + 1, text, at: Date.now() }].slice(-8);
  log(state, `Narrator: ${text}`);
}
