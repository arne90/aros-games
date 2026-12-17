import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Snapshot } from './types';
import { votePassed, voteResolved } from './gameCues';

export type VoteReveal = { id: number; voters: string[]; passed: boolean };

export function useTableCues(snapshot: Snapshot) {
  const previous = useRef(snapshot.game!);
  const serial = useRef(0);
  const [vote, setVote] = useState<VoteReveal | null>(null);
  const [revoked, setRevoked] = useState<string[]>([]);

  const game = snapshot.game!;
  // Layout effect: update before paint so the vote tags don't flash statically for a frame before the reveal.
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = game;
    if (before.startedAt !== game.startedAt) {
      setVote(null);
      setRevoked([]);
      return;
    }
    const ballot = game.lastVotes;
    if (ballot && voteResolved(before, game)) {
      const voters = snapshot.players.filter((p) => p.id in ballot).map((p) => p.id);
      setVote({ id: ++serial.current, voters, passed: votePassed(ballot) });
    }
    const added = game.deadIds.filter((id) => !before.deadIds.includes(id));
    if (added.length) setRevoked((ids) => [...ids, ...added]);
  }, [game, snapshot.players]);

  useEffect(() => {
    if (!vote) return;
    const timer = window.setTimeout(() => setVote(null), 2150);
    return () => window.clearTimeout(timer);
  }, [vote]);

  return { vote, revoked };
}
