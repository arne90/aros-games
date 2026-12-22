import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Snapshot } from './types';
import { votePassed, voteResolved } from './gameCues';

export type VoteReveal = { id: number; voters: string[]; passed: boolean; approve: number; architect?: string; failedVotes: number };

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
      const passed = votePassed(ballot);
      const architect = snapshot.players.find((p) => p.id === game.chancellorId)?.name;
      setVote({ id: ++serial.current, voters, passed, approve: Object.values(ballot).filter(Boolean).length,
        architect, failedVotes: passed ? 0 : game.failCount || 3 });
    }
    const added = game.deadIds.filter((id) => !before.deadIds.includes(id));
    if (added.length) setRevoked((ids) => [...ids, ...added]);
  }, [game, snapshot.players]);

  useEffect(() => {
    if (!vote) return;
    const timer = window.setTimeout(() => setVote(null), 3000);
    return () => window.clearTimeout(timer);
  }, [vote]);

  return { vote, revoked };
}
