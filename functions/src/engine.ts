/*
 * engine.ts — server-side action handlers for "Zero Day".
 * Every mutation is validated here; the client never decides outcomes.
 * Theme: White Hats vs Black Hats. The hidden black-hat leader is "Root".
 * President -> "Team Lead", Chancellor -> "Architect".
 */
import {
  type State,
  type BallotResolution,
  type Side,
  TOTAL_PATCH,
  TOTAL_EXPLOIT,
  powerForExploit,
  vetoUnlocked,
  nextLeadSeat,
  blacklist,
  alivePlayers,
  ROOT_ELECTION_EXPLOITS,
  shuffle,
  log,
  narrate,
} from './rules';

export interface ActResult {
  error?: string;
}

export interface NameLookup {
  (id: string): string;
}

function err(msg: string): ActResult {
  return { error: msg };
}

function isSeated(state: State, id: string | undefined): id is string {
  return id !== undefined && state.order.includes(id);
}

function finish(state: State, winner: Side, reason: NonNullable<State['winReason']>) {
  state.phase = 'game_over';
  state.winner = winner;
  state.winReason = reason;
  narrate(state, winner === 'white' ? 'white_win' : 'black_win');
}

function finishIfWon(state: State) {
  if (state.patchCount >= TOTAL_PATCH) {
    finish(state, 'white', 'patches');
  } else if (state.exploitCount >= TOTAL_EXPLOIT) {
    finish(state, 'black', 'exploits');
  }
}

// A live board holds at most 4 patches and 5 exploits. Even the smallest starting
// deck (15 cards) leaves at least 6 unplayed cards available between hands.
// Reshuffle with the discard pile before drawing so a hand never splits a shuffle.
function refillDeck(state: State) {
  if (state.deck.length >= 3) return;
  state.deck = shuffle([...state.deck, ...state.discard]);
  state.discard = [];
  log(state, 'The firewall queue was reshuffled.');
}

function draw(state: State, n: number): Side[] {
  refillDeck(state);
  return state.deck.splice(-n).reverse();
}

// Moves leadership on. After a hand-picked Lead, the rotation resumes from the seat after the Lead who picked them.
function endRound(state: State) {
  const picked = state.pickedLeadId;
  state.pickedLeadId = null;
  state.chancellorId = null;
  state.powerTarget = null;
  state.vetoRequested = false;
  refillDeck(state);
  if (picked && !state.dead.includes(picked)) {
    state.presidentId = picked;
  } else {
    state.leadIdx = nextLeadSeat(state, state.leadIdx);
    state.presidentId = state.order[state.leadIdx];
  }
  state.phase = 'nominate';
}

function chaos(state: State) {
  const card = draw(state, 1)[0];
  state.lastPresidentId = null;
  state.lastChancellorId = null;
  state.chancellorId = null;
  log(state, 'Chaos: three failed votes — an emergency card was enacted.');
  narrate(state, 'chaos');
  enact(state, card, true);
}

function enact(state: State, card: Side, fromChaos = false) {
  state.failCount = 0;
  state.lastInvestigation = null;
  state.sawCards = null;
  if (!fromChaos && state.presidentId && state.chancellorId) {
    state.history = [...(state.history ?? []), { leadId: state.presidentId, archId: state.chancellorId, card }];
  }
  if (card === 'white') {
    state.patchCount += 1;
    log(state, `A Security Patch was pushed to the Mainframe (${state.patchCount}/${TOTAL_PATCH}).`);
    if (state.patchCount === 1) narrate(state, 'first_patch');
  } else {
    state.exploitCount += 1;
    log(state, `A Zero-Day Exploit landed on the Mainframe (${state.exploitCount}/${TOTAL_EXPLOIT}).`);
    if (state.exploitCount === 1) narrate(state, 'first_exploit');
    if (state.exploitCount === ROOT_ELECTION_EXPLOITS) narrate(state, 'danger_zone');
  }
  finishIfWon(state);
  if (state.phase === 'game_over') return;

  if (!fromChaos && state.pace === 'table') {
    state.phase = 'claims';
    log(state, 'Team Lead and Architect: tell the table what you saw.');
    narrate(state, 'claims');
    return;
  }
  afterPolicy(state, card, fromChaos);
}

function afterPolicy(state: State, card: Side, fromChaos = false) {
  // Powers depend on the starting table size, not on how many are still in.
  const power = !fromChaos && card === 'black' ? powerForExploit(state.exploitCount, state.order.length) : null;
  if (power) {
    state.phase =
      power === 'investigate' ? 'exec_investigate'
      : power === 'peek' ? 'exec_peek'
      : power === 'pick' ? 'exec_pick'
      : 'exec_execute';
    return;
  }
  endRound(state);
}

export function nominate(state: State, actorId: string, chancellorId: string | undefined, now = Date.now()): ActResult {
  if (state.phase !== 'nominate') return err('Not accepting nominations right now.');
  if (actorId !== state.presidentId) return err('Only the Team Lead nominates.');
  if (!isSeated(state, chancellorId)) return err('That player is not seated at this table.');
  if (state.dead.includes(chancellorId)) return err('That player has been locked out.');
  if (chancellorId === actorId) return err('You cannot nominate yourself.');
  if (blacklist(state).includes(chancellorId)) {
    return err('That player served on the last team and is term-limited.');
  }
  state.chancellorId = chancellorId;
  state.votes = {};
  if (state.pace === 'table') {
    state.phase = 'debate';
    if (state.debateSeconds) state.phaseEndsAt = now + state.debateSeconds * 1000;
    log(state, 'A new Architect is nominated. Make your case: is this team safe?');
    narrate(state, 'debate');
  } else {
    state.phase = 'vote';
    log(state, 'The Team Lead nominated a new Architect. Voting opens.');
  }
  return {};
}

function openVote(state: State, timedOut = false) {
  delete state.phaseEndsAt;
  state.phase = 'vote';
  log(state, timedOut ? 'Debate time is up. Voting opens.' : 'The Team Lead called the vote.');
}

function callVote(state: State, actorId: string): ActResult {
  if (state.phase !== 'debate') return err('No debate in progress.');
  if (actorId !== state.presidentId) return err('Only the Team Lead calls the vote.');
  openVote(state);
  return {};
}

const VOTE_REVEAL_MS = 3_000;

export function timedPhaseAt(state: State): number | undefined {
  if (state.phase === 'debate') return state.phaseEndsAt;
  if (state.phase === 'vote_reveal') return state.voteRevealAt;
  return undefined;
}

// Keep ballots sealed in the outward state until the server deadline. The
// prepared outcome makes every read consistent even when a draw reshuffles.
export function advanceTimedPhase(state: State, nameOf: NameLookup, now = Date.now()): boolean {
  const deadline = timedPhaseAt(state);
  if (deadline === undefined || now < deadline) return false;
  if (state.phase === 'debate') openVote(state, true);
  else if (state.pendingResolution) {
    Object.assign(state, structuredClone(state.pendingResolution));
    delete state.pendingResolution;
  } else {
    // Table-talk games that sealed ballots before this code was deployed.
    resolveVote(state, nameOf);
  }
  state.phaseStartedAt = deadline;
  return true;
}

/** A pure view of an expired debate or a prepared ballot, before any write. */
export function projectTimedPhase(state: State, now: number): State {
  const deadline = timedPhaseAt(state);
  if (deadline === undefined || now < deadline || (state.phase === 'vote_reveal' && !state.pendingResolution)) return state;
  const projected = { ...state, log: [...state.log] };
  advanceTimedPhase(projected, (id) => id, now);
  return projected;
}

export function voteView(state: State) {
  const revealing = state.phase === 'vote_reveal';
  return {
    lastVotes: revealing ? null : state.lastVotes ?? null,
    votedCount: state.votes ? Object.keys(state.votes).length : null,
    votedIds: state.phase === 'vote' || revealing ? Object.keys(state.votes ?? {}) : [],
    voteRevealAt: state.voteRevealAt,
  };
}

export function vote(
  state: State,
  playerId: string,
  approve: boolean,
  nameOf: NameLookup,
  now = Date.now(),
): ActResult {
  if (state.phase !== 'vote') return err('No vote in progress.');
  if (state.dead.includes(playerId)) return err('Locked-out players cannot vote.');
  if (state.votes && playerId in state.votes) return err('You already voted.');
  const votes = state.votes ?? {};
  votes[playerId] = approve;
  state.votes = votes;
  if (alivePlayers(state).some((id) => !(id in votes))) return {};

  if (state.pace === 'table') {
    state.phase = 'vote_reveal';
    state.voteRevealAt = now + VOTE_REVEAL_MS;
    log(state, 'Ballots sealed. Stand by for the tally.');
    narrate(state, 'vote_reveal');
    state.pendingResolution = prepareResolution(state, nameOf);
  } else {
    resolveVote(state, nameOf);
  }
  return {};
}

function prepareResolution(state: State, nameOf: NameLookup): BallotResolution {
  const next = structuredClone(state);
  resolveVote(next, nameOf);
  const { phase, log, narration, hand, deck, discard, lastVotes, votes, lastPresidentId, lastChancellorId,
    presidentId, chancellorId, leadIdx, failCount, patchCount, exploitCount, winner, winReason,
    lastInvestigation, sawCards, pickedLeadId, powerTarget, vetoRequested } = next;
  return { phase, log, narration, hand, deck, discard, lastVotes, votes, lastPresidentId, lastChancellorId,
    presidentId, chancellorId, leadIdx, failCount, patchCount, exploitCount, winner, winReason,
    lastInvestigation, sawCards, pickedLeadId, powerTarget, vetoRequested };
}

function resolveVote(state: State, nameOf: NameLookup) {
  const votes = state.votes!;
  const voters = alivePlayers(state);
  let yes = 0;
  for (const v of Object.values(votes)) if (v) yes++;
  const passed = yes * 2 > voters.length;
  const tally = `${yes} for / ${voters.length - yes} against`;
  state.votes = null;
  state.lastVotes = votes;

  if (!passed) {
    state.failCount += 1;
    state.chancellorId = null;
    log(state, `The vote failed (${tally}).`);
    if (state.failCount >= 3) {
      chaos(state);
      return;
    }
    state.leadIdx = nextLeadSeat(state, state.leadIdx);
    state.presidentId = state.order[state.leadIdx];
    state.phase = 'nominate';
    return;
  }

  log(state, `The vote passed (${tally}). ${nameOf(state.chancellorId!)} is the new Architect.`);
  state.lastPresidentId = state.presidentId;
  state.lastChancellorId = state.chancellorId;
  if (state.exploitCount >= ROOT_ELECTION_EXPLOITS && state.roles[state.chancellorId!] === 'root') {
    log(state, `Root revealed: ${nameOf(state.chancellorId!)}. The Black Hats seized the Mainframe.`);
    finish(state, 'black', 'root_elected');
    return;
  }
  state.phase = 'legislate_president';
  state.hand = draw(state, 3);
}

export function presidentDiscard(state: State, actorId: string, cardIdx: number): ActResult {
  if (state.phase !== 'legislate_president') return err('No hand to play.');
  if (actorId !== state.presidentId) return err('Only the Team Lead discards.');
  if (!state.hand || cardIdx < 0 || cardIdx >= state.hand.length) return err('Invalid card.');
  const discarded = state.hand.splice(cardIdx, 1)[0];
  state.discard.push(discarded);
  state.chancellorHand = state.hand;
  state.hand = null;
  state.phase = 'legislate_chancellor';
  return {};
}

export function chancellorEnact(state: State, actorId: string, cardIdx: number): ActResult {
  if (state.phase !== 'legislate_chancellor') return err('Not the Architect\'s move yet.');
  if (actorId !== state.chancellorId) return err('Only the Architect enacts.');
  if (!state.chancellorHand || cardIdx < 0 || cardIdx >= state.chancellorHand.length) {
    return err('Invalid card.');
  }
  const card = state.chancellorHand.splice(cardIdx, 1)[0];
  state.discard.push(...state.chancellorHand);
  state.chancellorHand = null;
  enact(state, card);
  return {};
}

function continueClaims(state: State, actorId: string): ActResult {
  if (state.phase !== 'claims') return err('No claims to close.');
  if (actorId !== state.presidentId) return err('Only the Team Lead moves on from claims.');
  // Only a government enactment enters claims, after appending to history.
  afterPolicy(state, state.history!.at(-1)!.card);
  return {};
}

export function investigate(state: State, actorId: string, targetId: string | undefined, nameOf: NameLookup): ActResult {
  if (state.phase !== 'exec_investigate') return err('No background check pending.');
  if (actorId !== state.presidentId) return err('Only the Team Lead investigates.');
  if (!isSeated(state, targetId)) return err('That player is not seated at this table.');
  if (targetId === actorId) return err('Pick someone else to investigate.');
  if (state.dead.includes(targetId)) return err('That player is already locked out.');
  if (state.investigated?.includes(targetId)) return err('That player has already had a background check.');
  state.investigated = [...(state.investigated ?? []), targetId];
  state.lastInvestigation = { byId: actorId, targetId, side: state.roles[targetId] === 'white' ? 'white' : 'black' };
  log(state, `The Team Lead ran a background check on ${nameOf(targetId)}.`);
  endRound(state);
  return {};
}

export function peek(state: State, actorId: string): ActResult {
  if (state.phase !== 'exec_peek') return err('Nothing to inspect.');
  if (actorId !== state.presidentId) return err('Only the Team Lead inspects.');
  refillDeck(state);
  state.sawCards = { byId: actorId, cards: state.deck.slice(-3).reverse() };
  log(state, 'The Team Lead inspected the next firewall queue.');
  endRound(state);
  return {};
}

export function pickLead(state: State, actorId: string, targetId: string | undefined, nameOf: NameLookup): ActResult {
  if (state.phase !== 'exec_pick') return err('No hand-off pending.');
  if (actorId !== state.presidentId) return err('Only the Team Lead hands off.');
  if (!isSeated(state, targetId)) return err('That player is not seated at this table.');
  if (state.dead.includes(targetId)) return err('That player is locked out.');
  if (targetId === actorId) return err('Pick someone other than yourself.');
  state.pickedLeadId = targetId;
  log(state, `The Team Lead hand-picked ${nameOf(targetId)} as the next Team Lead.`);
  endRound(state);
  return {};
}

export function execute(state: State, actorId: string, targetId: string | undefined, nameOf: NameLookup): ActResult {
  if (state.phase !== 'exec_execute') return err('No revocation pending.');
  if (actorId !== state.presidentId) return err('Only the Team Lead revokes access.');
  if (!isSeated(state, targetId)) return err('That player is not seated at this table.');
  if (targetId === actorId) return err('You cannot revoke your own access.');
  if (state.dead.includes(targetId)) return err('Already locked out.');
  if (state.pace === 'table') {
    state.pendingTargetId = targetId;
    state.phase = 'last_words';
    log(state, `Last words: ${nameOf(targetId)} has the floor.`);
    narrate(state, 'last_words');
    return {};
  }
  revoke(state, targetId, nameOf);
  return {};
}

function decideRevoke(state: State, actorId: string, confirm: boolean, nameOf: NameLookup): ActResult {
  if (state.phase !== 'last_words' || !state.pendingTargetId) return err('No revocation to confirm.');
  if (actorId !== state.presidentId) return err('Only the Team Lead decides the revoke.');
  const targetId = state.pendingTargetId;
  delete state.pendingTargetId;
  if (confirm) revoke(state, targetId, nameOf);
  else {
    state.phase = 'exec_execute';
    log(state, 'The Team Lead withdrew the revoke. Select a target again.');
  }
  return {};
}

function revoke(state: State, targetId: string, nameOf: NameLookup) {
  state.dead.push(targetId);
  const wasRoot = state.roles[targetId] === 'root';
  if (wasRoot) {
    log(state, `Access revoked: ${nameOf(targetId)} was the Root!`);
    narrate(state, 'lockout');
    finish(state, 'white', 'root_locked_out');
    return;
  }
  log(state, `Access revoked: ${nameOf(targetId)} was cut off from the terminal.`);
  narrate(state, 'lockout');
  endRound(state);
}

export function proposeVeto(state: State, actorId: string): ActResult {
  if (state.phase !== 'legislate_chancellor') return err('Cannot veto now.');
  if (actorId !== state.chancellorId) return err('Only the Architect can propose a veto.');
  if (!vetoUnlocked(state.exploitCount)) return err('Veto is not unlocked yet.');
  if (state.vetoRequested) return err('The Team Lead already rejected a veto for this hand.');
  state.vetoRequested = true;
  state.phase = 'veto_proposed';
  log(state, 'The Architect proposed scrapping the whole hand (veto).');
  return {};
}

export function vetoDecision(state: State, actorId: string, accept: boolean): ActResult {
  if (state.phase !== 'veto_proposed') return err('No veto pending.');
  if (actorId !== state.presidentId) return err('Only the Team Lead decides the veto.');
  if (accept) {
    state.discard.push(...state.chancellorHand!);
    state.chancellorHand = null;
    state.vetoRequested = false;
    state.failCount += 1;
    log(state, 'The Team Lead accepted the veto — the hand was scrapped.');
    if (state.failCount >= 3) {
      chaos(state);
      return {};
    }
    endRound(state);
    return {};
  }
  // vetoRequested stays true so the same hand cannot be vetoed twice; endRound clears it.
  state.phase = 'legislate_chancellor';
  log(state, 'The Team Lead rejected the veto — the Architect must enact a card.');
  return {};
}


export interface MoveInput {
  move: string;
  playerId?: string;
  cardIdx?: number;
  approve?: boolean;
  accept?: boolean;
}

export function dispatch(state: State, actorId: string, m: MoveInput, nameOf: NameLookup, now = Date.now()): ActResult {
  const targetId = m.playerId;
  const cardIdx = Number(m.cardIdx ?? -1);
  switch (m.move) {
    case 'nominate': return nominate(state, actorId, targetId, now);
    case 'call_vote': return callVote(state, actorId);
    case 'vote': return vote(state, actorId, Boolean(m.approve), nameOf, now);
    case 'discard': return presidentDiscard(state, actorId, cardIdx);
    case 'enact': return chancellorEnact(state, actorId, cardIdx);
    case 'continue': return continueClaims(state, actorId);
    case 'investigate': return investigate(state, actorId, targetId, nameOf);
    case 'peek': return peek(state, actorId);
    case 'pick': return pickLead(state, actorId, targetId, nameOf);
    case 'execute': return execute(state, actorId, targetId, nameOf);
    case 'confirm_execute': return decideRevoke(state, actorId, true, nameOf);
    case 'cancel_execute': return decideRevoke(state, actorId, false, nameOf);
    case 'veto': return proposeVeto(state, actorId);
    case 'veto_decision': return vetoDecision(state, actorId, Boolean(m.accept));
    default: return { error: 'Unknown move.' };
  }
}
