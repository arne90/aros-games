// Headless, deterministic (with injected RNG) game engine for Firewall.
// Coordinates are in a WIDTH x HEIGHT logical space; time is in seconds.

export const WIDTH = 560;
export const HEIGHT = 430;
export const LANES = 7;
export const SHIELD_Y = 355;
export const CORE_Y = 404;
export const PACKET_RADIUS = 11;

export type PacketKind = 'clean' | 'malicious' | 'wide' | 'slow' | 'patch';

export interface Packet {
  id: number;
  kind: PacketKind;
  x: number;
  y: number;
}

export interface GameState {
  score: number;
  combo: number;
  multiplier: number;
  integrity: number;
  elapsed: number;
  shieldX: number;
  shieldWidth: number;
  packets: Packet[];
  wideLeft: number;
  slowLeft: number;
  ended: boolean;
  // internal
  nextId: number;
  spawnTimer: number;
  spawnCount: number;
  lastMalLane: number;
  lastMalTime: number;
  sincePowerup: number;
}

export interface GameEvent {
  kind: 'block' | 'pass' | 'false-positive' | 'breach' | 'wide' | 'slow' | 'patch';
  x: number;
  y: number;
  points?: number;
}

export interface GameInput {
  direction: -1 | 0 | 1;
  targetX: number | null;
}

export const MAX_INTEGRITY = 3;
export const BASE_SHIELD_WIDTH = 90;
export const WIDE_SHIELD_WIDTH = 150;
export const WIDE_DURATION = 10;
export const SLOW_DURATION = 7;
export const SLOW_FACTOR = 0.55;
export const KEY_SPEED = 460; // px/s keyboard shield speed
export const POINTER_SPEED = 900; // px/s when following a mouse/touch target
export const MAX_STEP = 0.1; // dt is clamped to this per call
const SUBSTEP = 1 / 60;
const FIRST_SPAWN = 0.05;

/** Centre x of a lane (0..LANES-1). */
export function laneX(lane: number): number {
  const margin = 40;
  return margin + (lane * (WIDTH - 2 * margin)) / (LANES - 1);
}

export function createGame(): GameState {
  return {
    score: 0,
    combo: 0,
    multiplier: 1,
    integrity: MAX_INTEGRITY,
    elapsed: 0,
    shieldX: laneX(3),
    shieldWidth: BASE_SHIELD_WIDTH,
    packets: [],
    wideLeft: 0,
    slowLeft: 0,
    ended: false,
    nextId: 1,
    spawnTimer: FIRST_SPAWN,
    spawnCount: 0,
    lastMalLane: -1,
    lastMalTime: 0,
    sincePowerup: 0,
  };
}

/** Ramp 0..1 over ~150s of play. */
function ramp(t: number): number {
  return Math.min(1, t / 150);
}

function fallSpeed(t: number): number {
  return 120 + 140 * ramp(t); // 120 -> 260 px/s
}

function spawnGap(t: number): number {
  return 1.2 - 0.7 * ramp(t); // 1.2s -> 0.5s
}

// Guaranteed opening: [gap before this spawn, kind, lane]
const OPENING: Array<[number, PacketKind, number]> = [
  [0, 'malicious', 1],
  [1.6, 'clean', 4],
  [1.4, 'malicious', 5],
  [1.3, 'malicious', 0],
  [1.2, 'clean', 2],
  [1.2, 'malicious', 6],
];

function add(state: GameState, kind: PacketKind, lane: number): void {
  state.packets.push({ id: state.nextId++, kind, x: laneX(lane), y: -PACKET_RADIUS });
  if (kind === 'malicious') {
    state.lastMalLane = lane;
    state.lastMalTime = state.elapsed;
  }
}

function spawn(state: GameState, random: () => number): number {
  const i = state.spawnCount++;
  if (i < OPENING.length) {
    const [, kind, lane] = OPENING[i];
    add(state, kind, lane);
    const next = OPENING[i + 1];
    return next ? next[0] : spawnGap(state.elapsed);
  }
  const t = state.elapsed;
  const pick = (n: number) => Math.min(n - 1, Math.floor(random() * n));
  const gap = spawnGap(t);

  let kind: PacketKind;
  const r = random();
  state.sincePowerup += gap;
  if (state.sincePowerup > 12 && r < 0.12) {
    state.sincePowerup = 0;
    const p = pick(3);
    kind = p === 0 ? 'wide' : p === 1 ? 'slow' : 'patch';
    if (kind === 'patch' && state.integrity >= MAX_INTEGRITY) kind = random() < 0.5 ? 'slow' : 'wide';
  } else {
    kind = random() < 0.5 + 0.15 * ramp(t) ? 'malicious' : 'clean';
  }

  // Fairness: the shield must be able to get from the previous malicious
  // lane to this lane in time (at 80% of key speed, with half shield width slack).
  let lanes: number[] = [];
  for (let l = 0; l < LANES; l++) lanes.push(l);
  if (kind !== 'clean' && state.lastMalLane >= 0) {
    const dt = Math.max(0, t - state.lastMalTime); // approximate arrival-time difference
    const reach = KEY_SPEED * 0.8 * dt + BASE_SHIELD_WIDTH / 2;
    lanes = lanes.filter((l) => Math.abs(laneX(l) - laneX(state.lastMalLane)) <= reach);
  }
  // Avoid a clean packet right on top of the malicious lane it would hide in.
  if (kind === 'clean' && state.lastMalLane >= 0 && t - state.lastMalTime < 0.7) {
    const f = lanes.filter((l) => l !== state.lastMalLane);
    if (f.length) lanes = f;
  }
  add(state, kind, lanes[pick(lanes.length)]);
  return gap;
}

function award(state: GameState, base: number): number {
  const pts = base * state.multiplier;
  state.score += pts;
  state.combo += 1;
  state.multiplier = Math.min(5, 1 + Math.floor(state.combo / 5));
  return pts;
}

function hurt(state: GameState): void {
  state.integrity -= 1;
  state.combo = 0;
  state.multiplier = 1;
  if (state.integrity <= 0) {
    state.integrity = 0;
    state.ended = true;
  }
}

function substep(state: GameState, dt: number, input: GameInput, random: () => number, events: GameEvent[]): void {
  state.elapsed += dt;
  state.wideLeft = Math.max(0, state.wideLeft - dt);
  state.slowLeft = Math.max(0, state.slowLeft - dt);
  state.shieldWidth = state.wideLeft > 0 ? WIDE_SHIELD_WIDTH : BASE_SHIELD_WIDTH;

  // Shield movement
  if (input.targetX !== null && Number.isFinite(input.targetX)) {
    const d = input.targetX - state.shieldX;
    const m = POINTER_SPEED * dt;
    state.shieldX += Math.abs(d) <= m ? d : Math.sign(d) * m;
  } else if (input.direction !== 0) {
    state.shieldX += input.direction * KEY_SPEED * dt;
  }
  const half = state.shieldWidth / 2;
  state.shieldX = Math.max(half, Math.min(WIDTH - half, state.shieldX));

  // Spawning (timer runs slower in real time while throttled, keeping spacing)
  const slow = state.slowLeft > 0 ? SLOW_FACTOR : 1;
  state.spawnTimer -= dt * slow;
  while (state.spawnTimer <= 0) state.spawnTimer += spawn(state, random);

  // Packet movement and collisions
  const v = fallSpeed(state.elapsed) * slow;
  const keep: Packet[] = [];
  for (const p of state.packets) {
    const prev = p.y;
    p.y += v * dt;
    let gone = false;
    if (prev < SHIELD_Y && p.y >= SHIELD_Y) {
      if (Math.abs(p.x - state.shieldX) <= state.shieldWidth / 2 + PACKET_RADIUS) {
        gone = true;
        const e = { x: p.x, y: SHIELD_Y };
        switch (p.kind) {
          case 'malicious':
            events.push({ kind: 'block', ...e, points: award(state, 10) });
            break;
          case 'clean':
            state.score = Math.max(0, state.score - 1);
            state.combo = 0;
            state.multiplier = 1;
            events.push({ kind: 'false-positive', ...e });
            break;
          case 'wide':
            state.wideLeft = WIDE_DURATION;
            state.shieldWidth = WIDE_SHIELD_WIDTH;
            events.push({ kind: 'wide', ...e });
            break;
          case 'slow':
            state.slowLeft = SLOW_DURATION;
            events.push({ kind: 'slow', ...e });
            break;
          case 'patch':
            state.integrity = Math.min(MAX_INTEGRITY, state.integrity + 1);
            events.push({ kind: 'patch', ...e });
            break;
        }
      }
    }
    if (!gone && p.y >= CORE_Y) {
      gone = true;
      const e = { x: p.x, y: CORE_Y };
      if (p.kind === 'clean') events.push({ kind: 'pass', ...e, points: award(state, 5) });
      else if (p.kind === 'malicious') {
        events.push({ kind: 'breach', ...e });
        hurt(state);
      }
    }
    if (!gone) keep.push(p);
    if (state.ended) break;
  }
  state.packets = state.ended ? [] : keep;
}

/**
 * Advance the game by dt seconds (mutates state). dt is clamped to MAX_STEP (0.1s)
 * and internally split into <=1/60s substeps so collisions are stable.
 * Does nothing once state.ended is true.
 */
export function stepGame(
  state: GameState,
  dt: number,
  input: GameInput,
  random: () => number = Math.random,
): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.ended || !(dt > 0)) return events;
  let left = Math.min(dt, MAX_STEP);
  while (left > 1e-9 && !state.ended) {
    const h = Math.min(SUBSTEP, left);
    substep(state, h, input, random, events);
    left -= h;
  }
  return events;
}
