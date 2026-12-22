import type { GameView, Snapshot } from './types';

export const VOTE_STEP_MS = 60;
export const VOTE_TAG_MS = 260;

function ballotKey(votes: GameView['lastVotes']) {
  return JSON.stringify(Object.entries(votes ?? {}).sort(([a], [b]) => a.localeCompare(b)));
}

export function voteResolved(before: GameView, after: GameView): boolean {
  if (!after.lastVotes || after.phase === 'vote' || after.phase === 'vote_reveal' || after.phase === 'debate') return false;
  if (before.phase === 'vote' || before.phase === 'vote_reveal' || before.voteRevealAt !== after.voteRevealAt || ballotKey(before.lastVotes) !== ballotKey(after.lastVotes)) return true;

  // A fast ballot can open and close between polls, with the same votes as last time.
  // The log is a rolling window; find its new suffix rather than comparing array identities.
  const overlap = Math.min(before.log.length, after.log.length);
  let shared = overlap;
  while (shared > 0 && !after.log.slice(0, shared).every((line, i) => line === before.log[before.log.length - shared + i])) {
    shared--;
  }
  return after.log.slice(shared).some((line) => /^The vote (passed|failed) \(/.test(line));
}

export function votePassed(votes: NonNullable<GameView['lastVotes']>): boolean {
  const ballot = Object.values(votes);
  return ballot.filter(Boolean).length * 2 > ballot.length;
}

export function waitingOnYou(snapshot: Snapshot): boolean {
  const { game: g, you } = snapshot;
  if (!g?.aliveIds.includes(you.id)) return false;

  switch (g.phase) {
    case 'vote': return !you.hasVoted;
    case 'legislate_chancellor': return g.chancellorId === you.id && !!you.hand?.length;
    case 'legislate_president': return g.presidentId === you.id && !!you.hand?.length;
    case 'exec_peek': return !!you.willPeek;
    case 'nominate':
    case 'debate':
    case 'claims':
    case 'last_words':
    case 'veto_proposed':
    case 'exec_investigate':
    case 'exec_pick':
    case 'exec_execute': return g.presidentId === you.id;
    default: return false;
  }
}
