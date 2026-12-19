import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, laneX, WIDTH, LANES, SHIELD_Y } from '../src/game/engine.ts';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
const idle = { direction: 0, targetX: null };

test('lanes span the field', () => {
  assert.equal(LANES, 7);
  assert.equal(laneX(0), 40);
  assert.equal(laneX(6), WIDTH - 40);
});

test('idle game ends via breaches', () => {
  const g = createGame();
  const r = rng(1);
  let breaches = 0;
  for (let i = 0; i < 60 * 120 && !g.ended; i++) {
    breaches += stepGame(g, 1 / 60, idle, r).filter((e) => e.kind === 'breach').length;
  }
  assert.ok(g.ended);
  assert.equal(g.integrity, 0);
  assert.ok(breaches >= 3);
  assert.ok(g.elapsed < 30);
});

test('opening malicious is left-ish and blockable around 3s', () => {
  const g = createGame();
  stepGame(g, 0.1, idle, rng(2));
  const p = g.packets[0];
  assert.equal(p.kind, 'malicious');
  assert.ok(p.x < WIDTH / 2);
  let ev = [];
  for (let i = 0; i < 60 * 4 && !ev.length; i++) {
    ev = stepGame(g, 1 / 60, { direction: 0, targetX: p.x }, rng(2)).filter((e) => e.kind === 'block');
  }
  assert.equal(ev.length, 1);
  assert.ok(g.elapsed > 2.5 && g.elapsed < 3.6);
  assert.equal(g.score, 10);
  assert.equal(g.combo, 1);
});

test('blocking clean is a false positive; combo resets', () => {
  const g = createGame();
  g.score = 25; g.combo = 7; g.multiplier = 2;
  g.packets.push({ id: 99, kind: 'clean', x: g.shieldX, y: SHIELD_Y - 1 });
  const ev = stepGame(g, 0.05, idle, () => 0.5);
  assert.ok(ev.some((e) => e.kind === 'false-positive'));
  assert.equal(g.integrity, 3);
  assert.equal(g.score, 24);
  assert.equal(g.combo, 0);
  assert.equal(g.multiplier, 1);
});

test('clean passing scores, multiplier rises', () => {
  const g = createGame();
  g.spawnTimer = 1e9;
  g.shieldX = 40;
  g.combo = 4;
  g.packets.push({ id: 99, kind: 'clean', x: 500, y: 400 });
  const ev = stepGame(g, 0.05, idle, () => 0.5);
  assert.equal(ev[0].kind, 'pass');
  assert.equal(g.combo, 5);
  assert.equal(g.multiplier, 2);
  assert.ok(g.score > 0);
});

test('powerups apply and expire', () => {
  const g = createGame();
  g.spawnTimer = 1e9;
  g.integrity = 1;
  for (const kind of ['wide', 'slow', 'patch']) {
    g.packets.push({ id: Math.random(), kind, x: g.shieldX, y: SHIELD_Y - 1 });
  }
  const ev = stepGame(g, 0.05, idle, () => 0.5).map((e) => e.kind);
  assert.deepEqual(ev.sort(), ['patch', 'slow', 'wide']);
  assert.equal(g.integrity, 2);
  assert.equal(g.shieldWidth, 150);
  assert.ok(g.slowLeft > 0);
  for (let i = 0; i < 60 * 11; i++) { g.spawnTimer = 1e9; stepGame(g, 0.1 / 6, idle); }
  assert.equal(g.wideLeft, 0);
  assert.equal(g.slowLeft, 0);
  assert.equal(g.shieldWidth, 90);
});

test('shield clamps and keyboard moves', () => {
  const g = createGame();
  for (let i = 0; i < 100; i++) stepGame(g, 0.1, { direction: -1, targetX: null }, rng(3));
  assert.equal(g.shieldX, g.shieldWidth / 2);
});

test('deterministic with same RNG; large dt is clamped', () => {
  const run = () => {
    const g = createGame(); const r = rng(7);
    for (let i = 0; i < 600; i++) stepGame(g, 1 / 30, { direction: i % 90 < 45 ? 1 : -1, targetX: null }, r);
    return JSON.stringify(g);
  };
  assert.equal(run(), run());
  const g = createGame();
  stepGame(g, 100, idle, rng(1));
  assert.ok(g.elapsed <= 0.1 + 1e-9);
});

test('malicious packets are always reachable (no breach for a tracker)', () => {
  const g = createGame(); const r = rng(11);
  let breaches = 0;
  for (let i = 0; i < 60 * 240 && g.elapsed < 240; i++) {
    g.integrity = 3; g.ended = false; // ignore incidental false positives of the naive bot
    const want = g.packets.filter((p) => p.kind === 'malicious').sort((a, b) => b.y - a.y)[0];
    breaches += stepGame(g, 1 / 60, { direction: 0, targetX: want ? want.x : null }, r).filter((e) => e.kind === 'breach').length;
  }
  assert.equal(breaches, 0);
});
