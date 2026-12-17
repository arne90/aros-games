import { useLayoutEffect, useRef, useState } from 'react';
import type { CharacterMood } from './characters';
import { votePassed, voteResolved, waitingOnYou } from './gameCues';
import type { Snapshot } from './types';

type MoodMap = Readonly<Partial<Record<string, CharacterMood>>>;
type Reaction = { mood: CharacterMood; ms: number };
const EMPTY: MoodMap = {};

function boardReactions(before: Snapshot | null, snapshot: Snapshot) {
  const { game, players } = snapshot;
  const old = before?.game;
  const reactions = new Map<string, Reaction[]>();
  if (!game) return reactions;

  const react = (id: string | null, mood: CharacterMood, ms = 2000) => {
    if (id) reactions.set(id, [{ mood, ms }]);
  };

  // Later (more consequential) public events take precedence when a poll batches several.
  if (old) {
    if (game.phase === 'vote' && (old.phase !== 'vote' || old.chancellorId !== game.chancellorId || old.presidentId !== game.presidentId)) {
      react(game.chancellorId, 'surprised', 1750);
    }
    if (game.lastVotes && voteResolved(old, game)) {
      if (votePassed(game.lastVotes)) {
        const nominee = old.phase === 'vote' ? old.chancellorId : game.chancellorId;
        if (nominee) reactions.set(nominee, [{ mood: 'surprised', ms: 650 }, { mood: 'smile', ms: 1550 }]);
      } else {
        // A failed ballot clears the nominee and rotates the Lead. Use the old
        // roster; a nomination that opened AND failed between polls has no public target.
        if (old.phase === 'vote' || old.phase === 'nominate') react(old.presidentId, 'eyeRoll');
        if (old.phase === 'vote') react(old.chancellorId, 'eyeRoll');
      }
    }
    if (game.patchCount > old.patchCount) players.forEach(({ id }) => react(id, 'happy', 2200));
    if (game.exploitCount > old.exploitCount) {
      players.forEach(({ id }) => react(id, game.exploitCount >= 3 ? 'alarmed' : 'concerned', 2400));
    }
    game.investigatedIds?.forEach((id) => {
      if (!old.investigatedIds?.includes(id)) react(id, 'investigated');
    });
    const revoked = game.deadIds.filter((id) => !old.deadIds.includes(id));
    if (revoked.length) {
      players.forEach(({ id }) => react(id, revoked.includes(id) ? 'revoked' : 'disbelief', 2100));
    }
  }
  if (game.phase === 'game_over' && game.winner && (!old?.winner || !old.reveal)) {
    // Never use private role/ally data. Only the already-public final reveal can distinguish teams.
    game.reveal?.forEach(({ id, role }) => {
      const team = role === 'white' ? 'white' : 'black';
      const result: Reaction = { mood: team === game.winner ? 'happy' : 'sad', ms: 2750 };
      const sequence = reactions.get(id);
      if (sequence?.[0].mood === 'revoked' || sequence?.[0].mood === 'disbelief') sequence.push(result);
      else reactions.set(id, [result]);
    });
  }
  return reactions;
}

export function useCharacterMoods(snapshot: Snapshot): MoodMap {
  const previous = useRef<Snapshot | null>(null);
  const timers = useRef(new Map<string, number[]>());
  const [moods, setMoods] = useState<MoodMap>(EMPTY);

  useLayoutEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((ids) => ids.forEach(window.clearTimeout));
      pending.clear();
      previous.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = snapshot;
    const sameGame = !!before?.game && before.code === snapshot.code && before.you.id === snapshot.you.id
      && before.game.startedAt === snapshot.game?.startedAt;
    const pending = timers.current;
    if (!sameGame) {
      pending.forEach((ids) => ids.forEach(window.clearTimeout));
      pending.clear();
      setMoods(EMPTY);
    }
    if (!snapshot.game) return;

    const reactions = boardReactions(sameGame ? before : null, snapshot);
    const ready = waitingOnYou(snapshot);
    const wasReady = !!(sameGame && before && waitingOnYou(before));
    if (ready && (!wasReady || snapshot.game.phase !== before?.game?.phase)) {
      const focus = { mood: 'focused', ms: 1700 } as const;
      const own = reactions.get(snapshot.you.id);
      reactions.set(snapshot.you.id, own ? [...own, focus] : [focus]);
    } else if (wasReady && !ready) {
      setMoods((active) => {
        if (active[snapshot.you.id] !== 'focused') return active;
        const next = { ...active };
        delete next[snapshot.you.id];
        return next;
      });
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    snapshot.players.forEach(({ id }, index) => {
      const sequence = reactions.get(id);
      if (!sequence) return;
      pending.get(id)?.forEach(window.clearTimeout);
      const timeouts: number[] = [];
      const schedule = (fn: () => void, delay: number) => {
        if (delay === 0) fn();
        else timeouts.push(window.setTimeout(fn, delay));
      };
      // The target starts at once so the seat doesn't grey out before the dizzy face appears.
      let delay = reduced || sequence[0].mood === 'revoked' ? 0 : Math.min(index * 25, 250);
      sequence.forEach(({ mood, ms }) => {
        schedule(() => {
          if (mood === 'focused' && (!previous.current || !waitingOnYou(previous.current))) return;
          setMoods((active) => active[id] === mood ? active : { ...active, [id]: mood });
        }, delay);
        delay += ms;
      });
      schedule(() => {
        pending.delete(id);
        setMoods((active) => {
          if (!(id in active)) return active;
          const next = { ...active };
          delete next[id];
          return next;
        });
      }, delay);
      pending.set(id, timeouts);
    });
  }, [snapshot]);

  return moods;
}
