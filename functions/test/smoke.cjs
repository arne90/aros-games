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
const engine = require(path.join(lib, 'engine.js'));
const { snapshotRev, snapshotReply, stableStringify } = require(path.join(lib, 'rev.js'));
const { STORIES, pickStory } = require(path.join(lib, 'stories.js'));
const { claimableLegacyWallets, grantWelcomeCache, mergeWallets, canRedeemInvite, firstGameReferrer, transferGift, recentPlayers } = require(path.join(lib, 'social.js'));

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

check('sanitizeEquip migrates legacy coverings and keeps the chosen hair under new headwear', () => {
  for (const id of ['hijab', 'turban']) {
    assert.equal(catalog.getItem(id).layer, 'head');
    assert.equal(catalog.getItem(id).price, 0);
    const legacy = Object.freeze({ hair: id, head: 'cap', hairTint: 'red' });
    const migrated = catalog.sanitizeEquip(legacy, new Set(['cap']));
    assert.equal(migrated.head, id);
    assert.equal(migrated.hair, 'short');
    assert.equal(migrated.hairTint, 'red');
    assert.deepEqual(catalog.sanitizeEquip(migrated, new Set()), migrated);
    for (const hair of catalog.itemsByLayer('hair')) {
      const modern = catalog.sanitizeEquip({ hair: hair.id, head: id }, new Set([hair.id]));
      assert.equal(modern.head, id);
      assert.equal(modern.hair, hair.id);
    }
  }
});

check('every table size clamps its bonus and deals exactly one Root and a White Hat majority', () => {
  const limits = { 5: [0, 0], 6: [0, 0], 7: [-1, 0], 8: [-1, 0], 9: [-1, 0], 10: [-1, 0] };
  const baseBlack = { 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 10: 3 };
  for (let size = 5; size <= 10; size++) {
    const [min, max] = limits[size];
    const seats = Array.from({ length: size }, (_, i) => `p${i}`);
    for (const bonus of [-1, 0, 1]) {
      const mix = rules.teamBalance(size, bonus);
      assert.equal(mix.minBlackBonus, min);
      assert.equal(mix.maxBlackBonus, max);
      assert.equal(mix.blackBonus, Math.max(min, Math.min(max, bonus)));
      assert.equal(mix.teamCounts.black, baseBlack[size] + mix.blackBonus);
      const roles = Object.values(rules.startGame(seats, bonus).roles);
      for (const [role, count] of Object.entries(mix.teamCounts)) assert.equal(roles.filter((r) => r === role).length, count);
      assert.ok(mix.teamCounts.white > mix.teamCounts.black + mix.teamCounts.root);
      assert.ok(mix.teamCounts.black >= 1);
    }
  }
  for (const size of [0, 4, 11]) assert.throws(() => rules.startGame(Array(size).fill('p')), /need 5-10 players/);
});

check('balance suggestions prioritize a Black Hat reduction or adjust the deck within bounds', () => {
  const streak = (winner) => Array.from({ length: 3 }, () => ({ winner }));
  const small = rules.teamBalance(5);
  const baseline = rules.teamBalance(7);
  const adjusted = rules.teamBalance(7, -1);
  assert.deepEqual(rules.suggestBalance(streak('black'), 3, 0, baseline, -2), { id: '3:blackBonus:-1', winner: 'black', change: { blackBonus: -1 } });
  assert.deepEqual(rules.suggestBalance(streak('white'), 6, 3, adjusted, 1), { id: '6:exploitBonus:2', winner: 'white', change: { exploitBonus: 2 } });
  assert.deepEqual(rules.suggestBalance(streak('black'), 3, 0, small), { id: '3:exploitBonus:-1', winner: 'black', change: { exploitBonus: -1 } });
  assert.deepEqual(rules.suggestBalance(streak('black'), 3, 0, adjusted, -1), { id: '3:exploitBonus:-2', winner: 'black', change: { exploitBonus: -2 } });
  assert.equal(rules.suggestBalance(streak('white'), 3, 0, small, 2), null);
  assert.equal(rules.suggestBalance(streak('black'), 3, 0, adjusted, -2), null);
  assert.equal(rules.suggestBalance(streak('black'), 3, 3, baseline), null);
  assert.equal(rules.suggestBalance(streak('black'), 5, 3, baseline), null);
  assert.equal(rules.suggestBalance([{ winner: 'white' }, ...streak('black').slice(1)], 3, 0, baseline), null);
});

check('every deck adjustment preserves six patches and at least nine exploits', () => {
  for (const bonus of [-2, -1, 0, 1, 2]) {
    assert.ok(rules.isExploitBonus(bonus));
    const deck = rules.makeDeck(bonus);
    assert.equal(deck.filter((card) => card === 'black').length, 11 + bonus);
    assert.equal(deck.filter((card) => card === 'white').length, 6);
    assert.equal(deck.length, 17 + bonus);
  }
  for (const bad of [3, -3, 0.5, '2', null, NaN, Infinity]) assert.ok(!rules.isExploitBonus(bad));
});

check('a player named Narrator: does not create a narrator log line', () => {
  const players = ['a', 'b', 'c', 'd', 'e'];
  const state = rules.startGame(players, 0, STORIES[0]);
  const root = players.find((id) => state.roles[id] === 'root');
  state.presidentId = players.find((id) => id !== root);
  state.exploitCount = 3;
  assert.equal(engine.nominate(state, state.presidentId, root).error, undefined);
  for (const id of players) assert.equal(engine.vote(state, id, true, () => 'Narrator:').error, undefined);
  assert.equal(state.winReason, 'root_elected');
  assert.equal(state.narration.length, 1);
  assert.deepEqual(state.log.filter((line) => line.startsWith('Narrator: ')), [`Narrator: ${state.narration[0].text}`]);
});

check('storyteller has 100 unique intros and avoids each of the previous 10 picks', () => {
  assert.equal(STORIES.length, 100);
  assert.equal(new Set(STORIES.map((text) => text.trim())).size, 100);
  const picks = [];
  for (let i = 0; i < 500; i++) {
    const { id, text } = pickStory(picks);
    assert.equal(text, STORIES[id]);
    assert.ok(!picks.slice(-10).includes(id), `story ${id} repeated within ten games`);
    picks.push(id);
  }
});

check('narration logs patch, exploit, Chaos, danger, lockout and win events; storyteller can be disabled', () => {
  const seats = ['a', 'b', 'c', 'd', 'e'];
  const state = rules.startGame(seats, 0, STORIES[0]);
  function forcedBallot(card) {
    state.phase = 'vote';
    state.chancellorId = seats.find((id) => id !== state.presidentId);
    state.failCount = 2;
    state.deck = [card, card, card];
    for (const id of seats) assert.ok(!engine.vote(state, id, false, (p) => p).error);
  }
  forcedBallot('white');
  assert.equal(state.patchCount, 1);
  assert.equal(state.narration.length, 2);
  forcedBallot('black');
  assert.equal(state.exploitCount, 1);
  assert.equal(state.narration.length, 4);
  state.exploitCount = 2;
  forcedBallot('black');
  assert.equal(state.exploitCount, 3);
  assert.equal(state.narration.length, 6);
  state.phase = 'exec_execute';
  const target = seats.find((id) => id !== state.presidentId);
  assert.equal(engine.execute(state, state.presidentId, target, (p) => p).error, undefined);
  assert.ok(state.narration.length >= 7);
  for (const event of state.narration) assert.ok(state.log.includes(`Narrator: ${event.text}`));
  const quiet = rules.startGame(seats);
  rules.narrate(quiet, 'white_win');
  assert.equal(quiet.narration, undefined);
});

check('nudge requires 20 seconds of phase idle and 15 seconds since that pair last nudged', () => {
  assert.equal(rules.nudgeReady(21_999, 2_000), false);
  assert.equal(rules.nudgeReady(22_000, 2_000), true);
  assert.equal(rules.nudgeReady(36_999, 2_000, 22_000), false);
  assert.equal(rules.nudgeReady(37_000, 2_000, 22_000), true);
  assert.equal(rules.nudgeReady(37_000, 2_000), true, 'different pair has no cooldown');
  assert.equal(rules.nudgeReady(37_000, 21_000, 22_000), false, 'new phase resets idle');
});

check('90 bot-only games finish across every table size and role/deck bonus combination', () => {
  const nameOf = (id) => id;
  for (let g = 0; g < 90; g++) {
    const size = 5 + (g % 6);
    const bonus = (Math.floor(g / 6) % 3) - 1;
    const exploitBonus = Math.floor(g / 18) - 2;
    const state = rules.startGame(Array.from({ length: size }, (_, i) => `p${i}`), bonus, STORIES[g], exploitBonus);
    let steps = 0;
    while (state.phase !== 'game_over') {
      const r = bots.runBotStep(state, () => true, nameOf);
      assert.ok(!r.error, `game ${g} step ${steps}: ${r.error}`);
      assert.ok(r.acted > 0, `game ${g} stalled in phase ${state.phase}`);
      assert.ok(++steps < 500, `game ${g} did not finish`);
      const remaining = [...state.deck, ...state.discard, ...(state.hand ?? []), ...(state.chancellorHand ?? [])];
      assert.equal(remaining.filter((card) => card === 'black').length + state.exploitCount, 11 + exploitBonus);
      assert.equal(remaining.filter((card) => card === 'white').length + state.patchCount, 6);
    }
    assert.ok(state.winReason, `game ${g} ended without a winReason`);
    assert.ok(state.narration?.length && state.log.at(-1) === `Narrator: ${state.narration.at(-1).text}`);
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

check('welcome cache grants once per new or old wallet and does not duplicate on claim', () => {
  const wallet = (leaked = 0) => ({ btc: 0, owned: [], equipped: {}, stats: catalog.emptyStats(), achievements: [],
    caches: { leaked, encrypted: 0, blackbox: 0, zeroday: 0 }, bytes: 0, pity: 0, history: [] });
  const guest = wallet(2);
  assert.equal(grantWelcomeCache(guest), true);
  assert.equal(guest.caches.leaked, 3);
  assert.equal(grantWelcomeCache(guest), false);
  const fresh = mergeWallets(wallet(), guest);
  assert.equal(grantWelcomeCache(fresh), false);
  assert.equal(fresh.caches.leaked, 3);
  const other = wallet();
  assert.equal(grantWelcomeCache(other), true);
  assert.equal(grantWelcomeCache(other), false);
  const both = mergeWallets(other, guest);
  assert.equal(both.caches.leaked, 3);
  assert.equal(both.welcomeCacheUnopened, true);
  other.caches.leaked--;
  other.welcomeCacheUnopened = false;
  const alreadyOpened = mergeWallets(other, guest);
  assert.equal(alreadyOpened.caches.leaked, 2);
  assert.equal(alreadyOpened.welcomeCacheUnopened, false);
  assert.equal(grantWelcomeCache(alreadyOpened), false);
  // Two guests that each opened their welcome cache, merged into a fresh account: one drop total.
  const g1 = wallet(); grantWelcomeCache(g1); g1.caches.leaked--; g1.welcomeCacheUnopened = false;
  const g2 = wallet(); grantWelcomeCache(g2); g2.caches.leaked--; g2.welcomeCacheUnopened = false;
  const twoOpened = mergeWallets(wallet(), g1, g2);
  assert.equal(twoOpened.caches.leaked, 0);
  assert.equal(twoOpened.welcomeCacheGranted, true);
  // Paid leaked caches survive when the extra welcome drop is still unopened.
  const paid = wallet(3); grantWelcomeCache(paid);
  const opened = wallet(); grantWelcomeCache(opened); opened.caches.leaked--; opened.welcomeCacheUnopened = false;
  assert.equal(mergeWallets(opened, paid).caches.leaked, 3);
  const old = mergeWallets(wallet(4), wallet(2));
  assert.equal(grantWelcomeCache(old), true);
  assert.equal(old.caches.leaked, 7);
  assert.equal(grantWelcomeCache(old), false);
  assert.ok(catalog.STARTER_ITEMS.every((id) => catalog.FREE_ITEMS.has(id)));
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

check('snapshot rev is a stable 12-hex tag and only an exact match is unchanged', () => {
  const view = { status: 'playing', game: { botTurn: false, canDriveBots: false, waitingIds: ['a'] }, you: { id: 'a' } };
  const reordered = { you: { id: 'a' }, game: { waitingIds: ['a'], canDriveBots: false, botTurn: false }, status: 'playing' };
  const rev = snapshotRev(view);
  assert.match(rev, /^[0-9a-f]{12}$/);
  assert.equal(snapshotRev(reordered), rev);
  assert.equal(stableStringify({ b: 1, a: undefined, c: [{ z: 1, y: 2 }] }), '{"b":1,"c":[{"y":2,"z":1}]}');
  const full = { ...view, rev };
  assert.deepEqual(snapshotReply(full, rev), { unchanged: true, rev });
  assert.equal(snapshotReply(full, undefined), full);
  assert.equal(snapshotReply(full, 'stale0000000'), full);
  assert.equal(snapshotReply(full, rev.toUpperCase()), full);
  const flipped = { ...view, game: { ...view.game, botTurn: true } };
  assert.notEqual(snapshotRev(flipped), rev);
  assert.equal(snapshotReply({ ...flipped, rev: snapshotRev(flipped) }, rev).unchanged, undefined);
});

console.log(`\n${passed} checks passed`);
