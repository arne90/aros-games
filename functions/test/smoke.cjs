#!/usr/bin/env node
/*
 * Smoke test for the game rules and the Encrypted Caches economy.
 * Runs against the compiled output: `npm --prefix functions run build && node functions/test/smoke.cjs`.
 * Exits non-zero on the first failure.
 */
const assert = require('node:assert/strict');
const path = require('node:path');

const lib = path.join(__dirname, '..', 'lib');
const catalog = require(path.join(lib, 'catalog.js'));
const rules = require(path.join(lib, 'rules.js'));
const bots = require(path.join(lib, 'bots.js'));

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

// Deterministic integer rng (mulberry32) so failures are reproducible.
function seeded(seed) {
  let a = seed >>> 0;
  return (max) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(r * max);
  };
}

check('every cache tier has odds summing to 100', () => {
  for (const [tier, spec] of Object.entries(catalog.CACHE_TIERS)) {
    const sum = Object.values(spec.odds).reduce((a, b) => a + b, 0);
    assert.equal(sum, 100, `${tier} odds sum to ${sum}`);
  }
});

check('cache rolls match stated odds within 1.5 percentage points', () => {
  const rng = seeded(42);
  const n = 20000;
  for (const [tier, spec] of Object.entries(catalog.CACHE_TIERS)) {
    const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < n; i++) counts[catalog.rollCache(tier, new Set(), 0, rng).rarity]++;
    for (const [rarity, pct] of Object.entries(spec.odds)) {
      const got = (counts[rarity] / n) * 100;
      assert.ok(Math.abs(got - pct) <= 1.5, `${tier}/${rarity}: ${got.toFixed(2)}% vs ${pct}%`);
    }
  }
});

check('pity guarantees epic or better on the 8th qualifying open', () => {
  const rng = seeded(7);
  for (let i = 0; i < 2000; i++) {
    const r = catalog.rollCache('encrypted', new Set(), catalog.PITY_THRESHOLD - 1, rng);
    assert.ok(r.rarity === 'epic' || r.rarity === 'legendary', `got ${r.rarity}`);
    assert.equal(r.newPity, 0);
  }
});

check('leaked caches neither advance nor reset pity', () => {
  const rng = seeded(9);
  for (let i = 0; i < 2000; i++) {
    assert.equal(catalog.rollCache('leaked', new Set(), 5, rng).newPity, 5);
  }
});

check('duplicates convert to Bytes and unlock-only items never drop', () => {
  const rng = seeded(11);
  const ownAll = new Set(catalog.CATALOG.map((i) => i.id));
  for (let i = 0; i < 2000; i++) {
    const r = catalog.rollCache('blackbox', ownAll, 0, rng);
    assert.ok(r.duplicate);
    assert.equal(r.bytes, catalog.DUPLICATE_BYTES[r.rarity]);
    assert.ok(!catalog.isUnlockItem(r.itemId), `unlock item ${r.itemId} dropped`);
  }
});

check('sanitizeEquip rejects unowned paid and unlock-only items', () => {
  const paid = catalog.CATALOG.find((i) => i.price > 0 && !i.unlock);
  const unlock = catalog.CATALOG.find((i) => i.unlock);
  const out = catalog.sanitizeEquip({ [paid.layer]: paid.id, [unlock.layer]: unlock.id }, new Set());
  assert.notEqual(out[paid.layer], paid.id);
  assert.notEqual(out[unlock.layer], unlock.id);
  const owned = catalog.sanitizeEquip({ [paid.layer]: paid.id }, new Set([paid.id]));
  assert.equal(owned[paid.layer], paid.id);
});

check('50 bot-only games reach game over with a win reason', () => {
  const nameOf = (id) => id;
  for (let g = 0; g < 50; g++) {
    const size = 5 + (g % 6);
    const state = rules.startGame(Array.from({ length: size }, (_, i) => `p${i}`));
    let steps = 0;
    while (state.phase !== 'game_over') {
      const r = bots.runBotStep(state, () => true, nameOf);
      assert.ok(!r.error, `game ${g} step ${steps}: ${r.error}`);
      assert.ok(r.acted > 0, `game ${g} stalled in phase ${state.phase}`);
      assert.ok(++steps < 500, `game ${g} did not finish`);
    }
    assert.ok(state.winReason, `game ${g} ended without a winReason`);
  }
});

console.log(`\n${passed} checks passed`);
