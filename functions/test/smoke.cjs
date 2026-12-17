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
const { claimableLegacyWallets, mergeWallets, canRedeemInvite, firstGameReferrer, transferGift, recentPlayers } = require(path.join(lib, 'social.js'));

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

check('claim merges currency, tier counts, cosmetics, pity and achievement progress', () => {
  const empty = { btc: 0, owned: ['generic'], equipped: {}, stats: catalog.emptyStats(), achievements: [],
    caches: { leaked: 0, encrypted: 0, blackbox: 0, zeroday: 0 }, bytes: 0, pity: 0, history: [] };
  const account = { ...empty, btc: 50, equipped: { hair: 'short' }, stats: { ...empty.stats, games: 4, wins: 3 },
    achievements: ['first_win'], caches: { leaked: 2, encrypted: 1, blackbox: 2, zeroday: 0 }, bytes: 30, pity: 2 };
  const guest = { ...empty, btc: 70, owned: ['generic', 'hoodie'], equipped: { hair: 'long', outfit: 'hoodie' },
    stats: { ...empty.stats, games: 6, wins: 2 }, achievements: ['first_win'],
    caches: { leaked: 3, encrypted: 0, blackbox: 1, zeroday: 1 }, bytes: 10, pity: 5 };
  const result = mergeWallets(account, guest);
  assert.equal(result.btc, 120);
  assert.deepEqual(result.caches, { leaked: 5, encrypted: 3, blackbox: 3, zeroday: 1 });
  assert.equal(result.bytes, 40);
  assert.equal(result.pity, 5);
  assert.deepEqual(result.equipped, { hair: 'short', outfit: 'hoodie' });
  assert.equal(result.stats.games, 10);
  assert.deepEqual(new Set(result.achievements), new Set(['first_win', 'wins_5', 'games_10']));
  assert.deepEqual(new Set(result.owned), new Set(['generic', 'hoodie', 'framelaurel', 'frameterminal', 'titlestandup']));
});

check('an account can claim both legacy device wallets only once', () => {
  const deviceWallets = [{ id: 'guest' }, { id: 'account-device' }];
  assert.deepEqual(claimableLegacyWallets(false, deviceWallets), deviceWallets);
  assert.deepEqual(claimableLegacyWallets(true, [{ id: 'new-device' }]), []);
  assert.deepEqual(claimableLegacyWallets(false, [deviceWallets[0], { ...deviceWallets[1], claimedBy: 'other' }]), [deviceWallets[0]]);
});

check('merge grants caches only for achievements new across all input wallets', () => {
  const wallet = { btc: 0, owned: [], equipped: {}, stats: { ...catalog.emptyStats(), games: 5 }, achievements: [],
    caches: { leaked: 0, encrypted: 0, blackbox: 0, zeroday: 0 }, bytes: 0, pity: 0, history: [] };
  assert.equal(mergeWallets(wallet, wallet).caches.encrypted, 1);
  const alreadyEarned = { ...wallet, stats: { ...wallet.stats, games: 10 }, achievements: ['games_10'], caches: { ...wallet.caches, encrypted: 2 } };
  assert.equal(mergeWallets(wallet, wallet, alreadyEarned).caches.encrypted, 2);
});

check('invite requires a new signed-in account and rewards only the first completed game', () => {
  const wallet = { uid: 'new', stats: catalog.emptyStats() };
  assert.ok(canRedeemInvite(wallet, 'referrer', true));
  assert.ok(!canRedeemInvite(wallet, 'referrer', false));
  assert.ok(!canRedeemInvite(wallet, 'new', true));
  assert.ok(!canRedeemInvite({ ...wallet, uid: undefined }, 'referrer', true));
  const invited = { ...wallet, invitedBy: 'referrer' };
  assert.ok(!canRedeemInvite(invited, 'other', true));
  assert.equal(firstGameReferrer(invited), 'referrer');
  assert.equal(firstGameReferrer({ ...invited, inviteRewarded: true }), undefined);
  assert.equal(firstGameReferrer({ ...invited, stats: { ...wallet.stats, games: 1 } }), undefined);
});

check('gift validates both sides before computing matching balances', () => {
  const sender = { uid: 'sender', btc: 20 };
  const recipient = { uid: 'recipient', btc: 7 };
  assert.deepEqual(transferGift(sender, recipient, 20), { debit: 0, credit: 27 });
  for (const amount of [21, 0, -1, 0.5, '2', Infinity, 2 ** 53]) assert.ok(transferGift(sender, recipient, amount).error);
  assert.ok(transferGift(sender, sender, 2).error);
  assert.ok(transferGift(sender, { btc: 7 }, 2).error);
  assert.ok(transferGift(sender, { ...recipient, btc: Number.MAX_SAFE_INTEGER }, 2).error);
  assert.equal(sender.btc, 20);
  assert.equal(recipient.btc, 7);
});

check('recent players exclude the owner and prioritize the latest 20 unique accounts', () => {
  const previous = Array.from({ length: 20 }, (_, i) => ({ uid: `player${i}`, name: `Player ${i}` }));
  const result = recentPlayers('me', [{ uid: 'me', name: 'Me' }, { uid: 'player3', name: 'New name' }, { uid: 'new', name: 'New' }], previous);
  assert.equal(result.length, 20);
  assert.deepEqual(result.slice(0, 2), [{ uid: 'player3', name: 'New name' }, { uid: 'new', name: 'New' }]);
  assert.equal(new Set(result.map((player) => player.uid)).size, 20);
});

check('a seat only enters everAfk when its bot successfully acts after the grace window', () => {
  const state = rules.startGame(['a', 'b', 'c', 'd', 'e']);
  const id = state.presidentId;
  const seat = { is_bot: false, afk: true, afk_marked_at: 500 };
  const nameOf = (playerId) => playerId;
  const afk = (playerId) => playerId === id;
  assert.equal(bots.runBotStep(state, () => false, nameOf, afk).acted, 0);
  assert.equal(bots.runBotStep(state, (playerId) => afk(playerId) && bots.botReady(seat, 5499), nameOf, afk).acted, 0);
  assert.deepEqual(state.everAfk, []);
  assert.equal(bots.runBotStep(state, (playerId) => afk(playerId) && bots.botReady(seat, 5500), nameOf, afk).acted, 1);
  assert.deepEqual(state.everAfk, [id]);
});

check('AFK humans and regular bots can drive a game through game_over', () => {
  const state = rules.startGame(['bot1', 'bot2', 'bot3', 'human1', 'human2']);
  const seats = Object.fromEntries(state.order.map((id) => [id, { is_bot: id.startsWith('bot'), afk: !id.startsWith('bot') }]));
  assert.ok(!bots.isBotDriven({ is_bot: false, afk: false }));
  const acted = new Set();
  for (let steps = 0; state.phase !== 'game_over'; steps++) {
    assert.ok(steps < 500, 'AFK game stalled');
    const result = bots.runBotStep(state, (id) => {
      if (!bots.isBotDriven(seats[id])) return false;
      acted.add(id);
      return true;
    }, (id) => id);
    assert.ok(result.acted > 0 && !result.error, result.error);
  }
  assert.ok(acted.has('human1') && acted.has('human2'));
  assert.ok(state.winReason);
});

console.log(`\n${passed} checks passed`);
