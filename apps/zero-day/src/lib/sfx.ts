import { useEffect, useRef } from 'react';
import type { Rarity } from '@catalog';
import type { Snapshot } from './types';
import { VOTE_STEP_MS, VOTE_TAG_MS, votePassed, voteResolved, waitingOnYou } from './gameCues';

const MUTE_KEY = 'zeroday-muted';
type Cue = 'flip' | 'deal' | 'stamp' | 'voteTick' | 'votePass' | 'voteFail' | 'revoke' | 'win' | 'lose' | 'yourTurn' | 'emote' | 'nudge'
  | 'cacheDrop' | 'decryptTick' | 'decryptWhine' | 'cacheCrack' | 'cacheCommon' | 'cacheRare' | 'cacheEpic' | 'cacheLegendary' | 'bytesCredit';
type Tone = [from: number, to: number, duration: number, offset?: number, wave?: OscillatorType];

const tones: Record<Cue, Tone[]> = {
  flip: [[220, 680, 0.13, 0, 'triangle']],
  deal: [[420, 230, 0.07], [520, 280, 0.08, 0.075], [620, 320, 0.07, 0.15]],
  stamp: [[110, 50, 0.15, 0, 'triangle']],
  voteTick: [[740, 450, 0.048, 0, 'triangle']],
  votePass: [[440, 440, 0.12], [660, 660, 0.16, 0.09]],
  voteFail: [[310, 260, 0.12, 0, 'triangle'], [225, 160, 0.17, 0.09, 'triangle']],
  revoke: [[135, 47, 0.23, 0, 'triangle'], [465, 133, 0.12, 0.045, 'square']],
  win: [[392, 392, 0.16], [494, 494, 0.16, 0.12], [587, 587, 0.16, 0.24], [784, 784, 0.32, 0.36, 'triangle']],
  lose: [[330, 330, 0.18], [262, 262, 0.18, 0.14], [196, 165, 0.32, 0.28, 'triangle']],
  yourTurn: [[600, 650, 0.07], [840, 840, 0.14, 0.09]],
  emote: [[440, 780, 0.11, 0, 'triangle']],
  nudge: [[520, 440, 0.09, 0, 'triangle'], [520, 440, 0.11, 0.13, 'triangle']],
  cacheDrop: [[118, 52, 0.18, 0, 'triangle']],
  decryptTick: [[710, 560, 0.053, 0, 'triangle']],
  decryptWhine: [[180, 1120, 0.36, 0, 'triangle']],
  cacheCrack: [[160, 53, 0.17, 0, 'triangle'], [820, 310, 0.09, 0, 'square']],
  cacheCommon: [[392, 392, 0.17], [523, 523, 0.24, 0.09]],
  cacheRare: [[392, 392, 0.16], [587, 587, 0.19, 0.07], [784, 784, 0.25, 0.15]],
  cacheEpic: [[330, 330, 0.19], [523, 523, 0.19, 0.08], [659, 659, 0.2, 0.16], [880, 880, 0.32, 0.24, 'triangle']],
  cacheLegendary: [[196, 196, 0.31, 0, 'triangle'], [523, 523, 0.22], [659, 659, 0.25, 0.08], [784, 784, 0.28, 0.16], [1047, 1047, 0.46, 0.24, 'triangle']],
  bytesCredit: [[580, 930, 0.065], [880, 1320, 0.11, 0.07]],
};

const noiseDurations: Partial<Record<Cue, number>> = { flip: 0.09, deal: 0.15, stamp: 0.11, revoke: 0.21, cacheCrack: 0.15 };
let context: AudioContext | undefined;
let output: GainNode | undefined;
let noise: AudioBuffer | undefined;
const IDLE_MS = 5000;
let idleTimer: number | undefined;
let lastCueEnd = 0;
let unlocked = false;
const scheduled = new Set<AudioScheduledSourceNode>();
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage unavailable */ }

export function isMuted() { return muted; }

export function setMuted(value: boolean) {
  muted = value;
  if (output && context) output.gain.setTargetAtTime(muted ? 0 : 0.32, context.currentTime, 0.015);
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* use in-memory setting */ }
}

function suspendAudio() {
  window.clearTimeout(idleTimer);
  idleTimer = undefined;
  if (context && context.state !== 'closed') void context.suspend().catch(() => undefined);
}

function checkAudioVisibility() {
  if (!document.hidden) return;
  lastCueEnd = 0;
  // Don't play cues that were interrupted in the background on the next resume.
  for (const source of scheduled) {
    try { source.stop(); } catch { /* source already ended */ }
  }
  suspendAudio();
}

function suspendAfterCue(remainingMs = 0) {
  lastCueEnd = Math.max(lastCueEnd, performance.now() + remainingMs);
  window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(suspendAudio, IDLE_MS + lastCueEnd - performance.now());
}

// Called only from trusted input, never during render or from a snapshot/poll.
export function unlockAudio(event: Event) {
  // Re-try on later gestures whenever the context isn't running (iOS 'interrupted', or a
  // script-initiated resume after idle suspend that Safari refused).
  if (!event.isTrusted || document.hidden || (unlocked && context?.state === 'running')) return;
  try {
    if (!context) {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      output = context.createGain();
      output.gain.value = muted ? 0 : 0.32;
      output.connect(context.destination);
    }
    if (context.state === 'running') unlocked = true;
    else void context.resume().then(() => { unlocked = true; }).catch(() => undefined);
    suspendAfterCue();
  } catch { /* audio is optional */ }
}

export function useAudioUnlock() {
  useEffect(() => {
    // Click covers keyboard activation as well as button taps. Pointerup also
    // unlocks audio on mobile before any resulting React click handler runs.
    window.addEventListener('pointerup', unlockAudio, true);
    window.addEventListener('keydown', unlockAudio, true);
    window.addEventListener('click', unlockAudio, true);
    document.addEventListener('visibilitychange', checkAudioVisibility);
    return () => {
      window.removeEventListener('pointerup', unlockAudio, true);
      window.removeEventListener('keydown', unlockAudio, true);
      window.removeEventListener('click', unlockAudio, true);
      document.removeEventListener('visibilitychange', checkAudioVisibility);
      suspendAudio();
    };
  }, []);
}

export function playSfx(cue: Cue, delay = 0) {
  const ctx = context;
  const bus = output;
  if (!ctx || !bus || muted || document.hidden || ctx.state === 'closed') return;
  try {
    // The context only exists after a trusted gesture. Leave it asleep until a cue.
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    const duration = noiseDurations[cue];
    const end = Math.max(duration ?? 0, ...tones[cue].map(([, , seconds, offset = 0]) => seconds + offset));
    suspendAfterCue(delay + end * 1000 + 5);
    const start = ctx.currentTime + 0.005 + delay / 1000;
    function envelope(at: number, duration: number, volume: number) {
      const gain = ctx!.createGain();
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(volume, at + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
      gain.connect(bus!);
      return gain;
    }
    for (const [from, to, duration, offset = 0, wave = 'sine'] of tones[cue]) {
      const at = start + offset;
      const oscillator = ctx.createOscillator();
      const gain = envelope(at, duration, wave === 'square' ? 0.045 : 0.15);
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(from, at);
      oscillator.frequency.exponentialRampToValueAtTime(to, at + duration);
      oscillator.connect(gain);
      oscillator.start(at);
      oscillator.stop(at + duration);
      scheduled.add(oscillator);
      oscillator.onended = () => { scheduled.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
    }
    if (duration) {
      if (!noise) {
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = envelope(start, duration, 0.15);
      filter.type = cue === 'stamp' ? 'lowpass' : 'bandpass';
      filter.frequency.value = cue === 'stamp' ? 520 : 1700;
      source.buffer = noise;
      source.connect(filter).connect(gain);
      source.start(start);
      source.stop(start + duration);
      scheduled.add(source);
      source.onended = () => { scheduled.delete(source); source.disconnect(); filter.disconnect(); gain.disconnect(); };
    }
  } catch { /* audio failures must never affect play */ }
}

const cacheStings: Record<Rarity, Cue> = { common: 'cacheCommon', rare: 'cacheRare', epic: 'cacheEpic', legendary: 'cacheLegendary' };
export function playCacheReveal(rarity: Rarity, duplicate: boolean) {
  playSfx(cacheStings[rarity]);
  if (duplicate) playSfx('bytesCredit', 300);
}

type AudibleSnapshot = Snapshot & { latestEmote?: { at?: number } | null };

export function useGameSfx(snapshot: AudibleSnapshot | null) {
  const previous = useRef<AudibleSnapshot | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = snapshot;
    if (!snapshot || !before || before.code !== snapshot.code || before.you.id !== snapshot.you.id) return;
    const { game: g, you } = snapshot;
    const old = before.game;
    if ((snapshot.latestEmote?.at ?? 0) > (before.latestEmote?.at ?? 0)) playSfx('emote');
    if (!g) return;
    const sameGame = !!old && old.startedAt === g.startedAt;
    if (you.hand?.length && (!sameGame || !before.you.hand?.length ||
      (g.phase === 'legislate_chancellor' && old.phase === 'legislate_president'))) playSfx('deal');
    if (waitingOnYou(snapshot) && (!sameGame || !waitingOnYou(before))) playSfx('yourTurn', you.hand?.length ? 220 : 0);
    if (!sameGame) return;
    const ballot = voteResolved(old, g) ? g.lastVotes : null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let outcomeDelay = 0;
    if (ballot) {
      const count = Object.keys(ballot).length;
      if (!reduced) for (let i = 0; i < count; i++) playSfx('voteTick', i * VOTE_STEP_MS);
      else playSfx('voteTick');
      outcomeDelay = reduced ? 80 : (count - 1) * VOTE_STEP_MS + VOTE_TAG_MS;
      playSfx(votePassed(ballot) ? 'votePass' : 'voteFail', outcomeDelay);
    } else if (g.phase === 'vote' && (g.votedCount ?? 0) > (old.phase === 'vote' ? old.votedCount ?? 0 : 0)) {
      playSfx('voteTick');
    }
    if (g.patchCount > old.patchCount || g.exploitCount > old.exploitCount) playSfx('stamp');
    const revoked = g.deadIds.some((id) => !old.deadIds.includes(id));
    if (revoked) playSfx('revoke');
    const role = you.role ?? g.reveal?.find((player) => player.id === you.id)?.role;
    if (g.winner && !old.winner && role) {
      const myTeam = role === 'white' ? 'white' : 'black';
      playSfx(g.winner === myTeam ? 'win' : 'lose', revoked ? 440 : outcomeDelay ? outcomeDelay + 230 : 140);
    }
  }, [snapshot]);
}
