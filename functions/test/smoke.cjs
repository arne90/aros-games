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

// ---- Table Talk (paced) server tests ----
check('new rooms require an explicit table-talk-capable client for the paced default', () => {
  for (const version of [undefined, null, 0, 1, '2', 2.5]) assert.equal(rules.newRoomPace(version), 'quick');
  for (const version of [2, 3]) assert.equal(rules.newRoomPace(version), 'table');
});

const T0 = 1_000_000;
const SEATS = ['a', 'b', 'c', 'd', 'e'];
const idName = (id) => id;

// Deterministic 5-seat table: a leads, roles fixed (root = e, black = d).
function forced(pace, debateSeconds = 30) {
  const state = rules.startGame(SEATS, 0, null, 0, { pace, debateSeconds });
  state.roles = { a: 'white', b: 'white', c: 'white', d: 'black', e: 'root' };
  state.leadIdx = 0;
  state.presidentId = 'a';
  state.startedAt = T0;
  state.phaseStartedAt = T0;
  return state;
}
const castAll = (state, ids, approve, now) => {
  for (const id of ids) assert.equal(engine.vote(state, id, approve, idName, now).error, undefined);
};
// Table pace: nominate, let the debate expire, return the time the vote opened.
function toVote(state, target, now = T0) {
  assert.equal(engine.nominate(state, 'a', target, now).error, undefined);
  assert.equal(state.phase, 'debate');
  assert.equal(engine.advanceTimedPhase(state, idName, now + 30_000), true);
  assert.equal(state.phase, 'vote');
  return now + 30_000;
}
// Casts all votes and returns the reveal time.
function voteAll(state, approve, now) {
  castAll(state, SEATS, approve, now);
  assert.equal(state.phase, 'vote_reveal');
  assert.equal(typeof state.voteRevealAt, 'number');
  return state.voteRevealAt;
}

check('quick pace and a legacy game with no pace keep the original flow', () => {
  const legacy = forced('quick');
  delete legacy.pace;
  for (const state of [legacy, forced('quick')]) {
    const lead = state.presidentId;
    const target = SEATS.find((id) => id !== lead);
    assert.equal(engine.nominate(state, lead, target).error, undefined);
    assert.equal(state.phase, 'vote');
    for (const id of SEATS) assert.equal(engine.vote(state, id, false, idName).error, undefined);
    assert.equal(state.phase, 'nominate');
    assert.equal(state.failCount, 1);
    assert.equal(Object.keys(state.lastVotes).length, 5);
    assert.equal(engine.advanceTimedPhase(state, idName), false);
    assert.equal(state.voteRevealAt, undefined);
    state.phase = 'legislate_chancellor';
    state.chancellorId = 'c';
    state.chancellorHand = ['black', 'white'];
    state.exploitCount = 3;
    assert.equal(engine.chancellorEnact(state, 'c', 0).error, undefined);
    assert.equal(state.phase, 'exec_execute');
    const victim = SEATS.find((id) => id !== state.presidentId && state.roles[id] !== 'root');
    assert.equal(engine.execute(state, state.presidentId, victim, idName).error, undefined);
    assert.ok(state.dead.includes(victim));
    assert.equal(state.phase, 'nominate');
  }
});

check('table pace nominate opens a debate, only the Lead can call the vote early', () => {
  const state = forced('table', 0);
  assert.equal(engine.nominate(state, 'a', 'b', T0).error, undefined);
  assert.equal(state.phase, 'debate');
  assert.equal(state.phaseEndsAt, undefined);
  assert.equal(engine.advanceTimedPhase(state, idName, T0 + 300_000), false);
  assert.deepEqual(bots.actorsNeeded(state), ['a']);
  assert.ok(engine.dispatch(state, 'b', { move: 'call_vote' }, idName, T0 + 1000).error, 'non-Lead call_vote rejected');
  assert.ok(engine.dispatch(state, 'e', { move: 'call_vote' }, idName, T0 + 1000).error);
  assert.equal(state.phase, 'debate');
  assert.ok(engine.vote(state, 'b', true, idName, T0 + 1000).error, 'no voting during debate');
  assert.equal(engine.dispatch(state, 'a', { move: 'call_vote' }, idName, T0 + 2000).error, undefined);
  assert.equal(state.phase, 'vote');
  assert.ok(engine.dispatch(state, 'a', { move: 'call_vote' }, idName, T0 + 2000).error, 'cannot call the vote twice');
});

check('a table debate expires only at its deadline', () => {
  const state = forced('table', 30);
  assert.equal(engine.nominate(state, 'a', 'b', T0).error, undefined);
  assert.equal(state.phaseEndsAt, T0 + 30_000);
  assert.equal(engine.advanceTimedPhase(state, idName, T0 + 29_999), false);
  assert.equal(state.phase, 'debate');
  assert.equal(engine.advanceTimedPhase(state, idName, T0 + 30_000), true);
  assert.equal(state.phase, 'vote');
  assert.equal(state.phaseEndsAt, undefined);
  assert.equal(engine.advanceTimedPhase(state, idName, T0 + 31_000), false);
  assert.ok(engine.dispatch(state, 'a', { move: 'nominate', playerId: 'c' }, idName, T0).error);
});

check('hidden ballot: nothing changes before the reveal, outcome applies after (pass)', () => {
  const state = forced('table');
  const now = toVote(state, 'b');
  castAll(state, ['a', 'b', 'c'], true, now);
  let view = engine.voteView(state);
  assert.equal(view.votedCount, 3);
  assert.deepEqual([...view.votedIds].sort(), ['a', 'b', 'c']);
  assert.ok(!view.lastVotes, 'no ballots exposed mid-vote');
  castAll(state, ['d', 'e'], false, now);
  const revealAt = state.voteRevealAt;
  assert.equal(typeof revealAt, 'number');
  assert.equal(revealAt, now + 3000);
  assert.equal(state.phase, 'vote_reveal');
  assert.equal(state.failCount, 0);
  assert.equal(state.lastChancellorId, null);
  assert.equal(state.hand, null);
  view = engine.voteView(state);
  assert.equal(view.votedCount, 5);
  assert.equal(view.voteRevealAt, revealAt);
  assert.ok(!view.lastVotes);
  assert.deepEqual(bots.actorsNeeded(state), [], 'nobody acts during the reveal');
  assert.equal(engine.advanceTimedPhase(state, idName, revealAt - 1), false);
  assert.equal(state.phase, 'vote_reveal');
  assert.equal(engine.advanceTimedPhase(state, idName, revealAt), true);
  assert.equal(state.phase, 'legislate_president');
  assert.equal(state.lastChancellorId, 'b');
  assert.equal(state.hand.length, 3);
  const after = engine.voteView(state);
  const beforeRev = snapshotRev({ game: { ...view, phase: 'vote_reveal' } });
  const afterView = { game: { ...after, phase: state.phase } };
  assert.notEqual(snapshotRev(afterView), beforeRev);
  assert.equal(snapshotReply({ ...afterView, rev: snapshotRev(afterView) }, beforeRev).unchanged, undefined);
  assert.equal(Object.keys(after.lastVotes).length, 5);
  assert.equal(after.lastVotes.a, true);
  assert.equal(after.lastVotes.d, false);
});

check('expired phases project before persistence, and acts consume the same prepared hand', () => {
  const state = forced('table');
  assert.equal(engine.nominate(state, 'a', 'b', T0).error, undefined);
  assert.equal(engine.projectTimedPhase(state, state.phaseEndsAt - 1), state);
  assert.equal(engine.projectTimedPhase(state, state.phaseEndsAt).phase, 'vote');
  assert.equal(state.phase, 'debate');
  const opensAt = state.phaseEndsAt;
  assert.equal(engine.advanceTimedPhase(state, idName, opensAt + 1), true);
  const revealAt = voteAll(state, true, opensAt + 2);
  assert.ok(state.pendingResolution, 'prepared resolution is server-only');
  assert.equal(engine.projectTimedPhase(state, revealAt - 1), state);
  assert.equal(engine.voteView(state).lastVotes, null);
  assert.equal(state.hand, null);
  const projected = engine.projectTimedPhase(state, revealAt);
  assert.equal(state.phase, 'vote_reveal');
  assert.equal(projected.phase, 'legislate_president');
  assert.equal(projected.pendingResolution, undefined);
  assert.equal(projected.phaseStartedAt, revealAt);
  assert.deepEqual(engine.projectTimedPhase(state, revealAt + 2000), projected);
  assert.equal(engine.advanceTimedPhase(state, idName, revealAt + 100), true);
  assert.deepEqual(state, projected);
  const [discarded, ...remaining] = projected.hand;
  assert.equal(engine.dispatch(state, 'a', { move: 'discard', cardIdx: 0 }, idName).error, undefined);
  assert.equal(state.discard.at(-1), discarded);
  assert.deepEqual(state.chancellorHand, remaining);
  assert.deepEqual(projected.hand, [discarded, ...remaining]);
});

check('hidden ballot: a failed vote rotates the Lead only after the reveal', () => {
  const state = forced('table');
  const now = toVote(state, 'b');
  const revealAt = voteAll(state, false, now);
  assert.equal(state.presidentId, 'a');
  assert.equal(state.failCount, 0);
  assert.equal(engine.advanceTimedPhase(state, idName, revealAt), true);
  assert.equal(state.failCount, 1);
  assert.equal(state.presidentId, 'b');
  assert.equal(state.phase, 'nominate');
});

check('hidden ballot: the third failed vote enacts chaos after the reveal', () => {
  const state = forced('table');
  state.failCount = 2;
  state.deck = ['white', 'black', 'black'];
  const now = toVote(state, 'b');
  const revealAt = voteAll(state, false, now);
  assert.equal(state.patchCount + state.exploitCount, 0);
  assert.equal(engine.advanceTimedPhase(state, idName, revealAt), true);
  assert.equal(state.failCount, 0);
  assert.equal(state.patchCount + state.exploitCount, 1);
  assert.equal(state.lastChancellorId, null);
  assert.equal(state.phase, 'nominate', 'chaos never has claims or a power');
});

check('hidden ballot: electing Root after 3 exploits is an instant win after the reveal', () => {
  const state = forced('table');
  state.exploitCount = 3;
  const now = toVote(state, 'e');
  const revealAt = voteAll(state, true, now);
  assert.equal(state.winner, null);
  assert.equal(engine.advanceTimedPhase(state, idName, revealAt), true);
  assert.equal(state.phase, 'game_over');
  assert.equal(state.winner, 'black');
  assert.equal(state.winReason, 'root_elected');
});

// Table pace play from a passed vote through the legislative session.
function toEnact(card) {
  const state = forced('table');
  state.deck = ['black', 'white', 'black', 'white', 'black', 'white'];
  const now = toVote(state, 'b');
  engine.advanceTimedPhase(state, idName, voteAll(state, true, now));
  assert.equal(state.phase, 'legislate_president');
  state.hand = card === 'white' ? ['white', 'black', 'black'] : ['black', 'black', 'white'];
  assert.equal(engine.presidentDiscard(state, 'a', 2).error, undefined);
  const idx = state.chancellorHand.indexOf(card);
  assert.equal(engine.chancellorEnact(state, 'b', idx).error, undefined);
  return state;
}

check('claims: Lead and Architect-enacted cards enter claims, then route to the next round without a power', () => {
  const state = toEnact('white');
  assert.equal(state.phase, 'claims');
  assert.deepEqual(bots.actorsNeeded(state), [state.presidentId]);
  assert.ok(engine.dispatch(state, 'c', { move: 'continue' }, idName, T0 + 99_000).error, 'only the Lead continues');
  assert.equal(engine.dispatch(state, 'a', { move: 'continue' }, idName, T0 + 99_000).error, undefined);
  assert.equal(state.phase, 'nominate');
  assert.equal(state.presidentId, 'b');
});

check('claims: a power-granting exploit routes from claims to the power phase', () => {
  const state = forced('table');
  state.exploitCount = 3; // 4th exploit is the execute power at every table size
  state.deck = ['black', 'black', 'black', 'white', 'white', 'white'];
  state.lastChancellorId = null;
  const now = toVote(state, 'b');
  engine.advanceTimedPhase(state, idName, voteAll(state, true, now));
  state.hand = ['black', 'black', 'white'];
  engine.presidentDiscard(state, 'a', 2);
  engine.chancellorEnact(state, 'b', 0);
  assert.equal(state.exploitCount, 4);
  assert.equal(state.phase, 'claims');
  assert.equal(engine.dispatch(state, 'a', { move: 'continue' }, idName, T0 + 99_000).error, undefined);
  assert.equal(state.phase, 'exec_execute');
});

check('last words: cancel returns to the execute pick, confirm locks out and the Root ends the game', () => {
  const make = () => {
    const state = forced('table');
    state.phase = 'exec_execute';
    state.exploitCount = 4;
    return state;
  };
  const cancelled = make();
  assert.equal(engine.dispatch(cancelled, 'a', { move: 'execute', playerId: 'c' }, idName, T0).error, undefined);
  assert.equal(cancelled.phase, 'last_words');
  assert.deepEqual(bots.actorsNeeded(cancelled), ['a']);
  assert.equal(cancelled.pendingTargetId, 'c');
  assert.ok(!cancelled.dead.includes('c'), 'nobody is locked out before confirmation');
  assert.ok(engine.dispatch(cancelled, 'b', { move: 'cancel_execute' }, idName, T0).error);
  assert.equal(engine.dispatch(cancelled, 'a', { move: 'cancel_execute' }, idName, T0).error, undefined);
  assert.equal(cancelled.phase, 'exec_execute');
  assert.deepEqual(cancelled.dead, []);
  assert.equal(cancelled.pendingTargetId, undefined);

  const confirmed = make();
  engine.dispatch(confirmed, 'a', { move: 'execute', playerId: 'c' }, idName, T0);
  assert.ok(engine.dispatch(confirmed, 'b', { move: 'confirm_execute' }, idName, T0).error);
  assert.equal(engine.dispatch(confirmed, 'a', { move: 'confirm_execute' }, idName, T0).error, undefined);
  assert.deepEqual(confirmed.dead, ['c']);
  assert.equal(confirmed.pendingTargetId, undefined);
  assert.equal(confirmed.phase, 'nominate');

  const root = make();
  engine.dispatch(root, 'a', { move: 'execute', playerId: 'e' }, idName, T0);
  engine.dispatch(root, 'a', { move: 'confirm_execute' }, idName, T0);
  assert.equal(root.phase, 'game_over');
  assert.equal(root.winner, 'white');
  assert.equal(root.winReason, 'root_locked_out');
});

check('game-winning enactments, including chaos, skip claims', () => {
  for (const card of ['white', 'black']) {
    const win = forced('table');
    win.patchCount = card === 'white' ? 4 : 0;
    win.exploitCount = card === 'black' ? 5 : 0;
    const now = toVote(win, 'b');
    engine.advanceTimedPhase(win, idName, voteAll(win, true, now));
    win.hand = [card, 'white', 'black'];
    assert.equal(engine.presidentDiscard(win, 'a', 2).error, undefined);
    assert.equal(engine.chancellorEnact(win, 'b', 0).error, undefined);
    assert.equal(win.phase, 'game_over');
    assert.equal(win.winner, card);
  }

  const chaos = forced('table');
  chaos.failCount = 2;
  chaos.patchCount = 4;
  chaos.deck = ['black', 'white', 'white'];
  const t = toVote(chaos, 'b');
  engine.advanceTimedPhase(chaos, idName, voteAll(chaos, false, t));
  assert.equal(chaos.winner, 'white');
  assert.equal(chaos.winReason, 'patches');
});

check('bots and AFK replacements advance each new Lead phase after four seconds; a human Lead does not', () => {
  for (const [phase, expected] of [['debate', 'vote'], ['claims', 'nominate'], ['last_words', 'nominate']]) {
    for (const replaced of [false, true]) {
      const state = forced('table');
      state.phase = phase;
      state.chancellorId = 'b';
      state.history = [{ leadId: 'a', archId: 'b', card: 'white' }];
      if (phase === 'last_words') state.pendingTargetId = 'c';
      if (!replaced) delete state.phaseStartedAt; // Fallback to startedAt.
      assert.deepEqual(bots.actorsNeeded(state), ['a']);
      const isAfkHuman = (id) => replaced && id === 'a';
      assert.equal(bots.runBotStep(state, (id) => id !== 'a', idName, isAfkHuman, T0 + 5000).acted, 0);
      assert.equal(bots.runBotStep(state, () => true, idName, isAfkHuman, T0 + 3999).acted, 0);
      assert.equal(bots.tableBotReadyAt(state), T0 + 4000);
      assert.deepEqual(bots.runBotStep(state, () => true, idName, isAfkHuman, T0 + 4000), { acted: 1 });
      assert.equal(state.phase, expected);
      assert.deepEqual(state.everAfk, replaced ? ['a'] : []);
    }
  }
});

check('bots do not act during a vote reveal and can finish a table-pace game', () => {
  const state = forced('table');
  const now = toVote(state, 'b');
  const revealAt = voteAll(state, true, now);
  assert.equal(bots.runBotStep(state, () => true, idName, () => false, revealAt - 1).acted, 0);
  let t = revealAt;
  for (let steps = 0; state.phase !== 'game_over'; steps++) {
    assert.ok(steps < 2000, 'table pace bot game stalled');
    t += 5_000;
    if (engine.advanceTimedPhase(state, idName, t)) continue;
    const res = bots.runBotStep(state, () => true, idName, () => false, t);
    assert.ok(!res.error, res.error);
    assert.equal(res.acted > 0, true, `no bots moved in ${state.phase}`);
  }
  assert.ok(state.winReason);
});

check('snapshot rev ignores game.serverNow but still tracks real changes', () => {
  const view = { status: 'playing', game: { phase: 'debate', serverNow: 1000, voteRevealAt: null }, you: { id: 'a' } };
  const rev = snapshotRev(view);
  const later = { ...view, game: { ...view.game, serverNow: 2000 } };
  assert.equal(snapshotRev(later), rev);
  assert.deepEqual(snapshotReply({ ...later, rev }, rev), { unchanged: true, rev });
  assert.notEqual(snapshotRev({ ...view, game: { ...view.game, phase: 'vote' } }), rev);
  assert.notEqual(snapshotRev({ ...view, game: { ...view.game, voteRevealAt: 5 } }), rev);
});

// Exercise the real HTTP handler without local credentials or a Firestore
// process. Aborted attempts discard staged writes, like Firestore does.
async function checkGameRequests() {
  const { createHash } = require('node:crypto');
  const { EventEmitter } = require('node:events');
  const firestore = require('firebase-admin/firestore');
  const code = 'ABCDE';
  const token = 'host-token';
  const hash = createHash('sha256').update(token).digest('hex');
  const timestamp = { toMillis: () => Date.now() };
  const rows = new Map(SEATS.map((id, seat) => [`zd_players/${id}`, {
    roomId: 'room', name: id, seat, is_host: id === 'a', token_hash: id === 'a' ? hash : '', last_seen: timestamp,
  }]));
  const aborts = [];
  const attempts = [];
  let nextId = 0;
  function collection(name) {
    const docs = (field, value) => ({
      limit: () => docs(field, value),
      get: async () => {
        const matching = [...rows].filter(([key, data]) => key.startsWith(`${name}/`) && data[field] === value);
        return { docs: await Promise.all(matching.map(([key]) => collection(name).doc(key.split('/')[1]).get())), empty: !matching.length };
      },
    });
    return {
      where: (field, _op, value) => docs(field, value),
      doc(id = `new-${++nextId}`) {
        const key = `${name}/${id}`;
        return {
          key,
          get: async () => {
            const data = rows.get(key);
            return { id, exists: data !== undefined, data: () => data, get: (field) => field === 'state' ? structuredClone(data?.state) : data?.[field] };
          },
        };
      },
      add: async () => {},
    };
  }
  const getFirestore = firestore.getFirestore;
  firestore.getFirestore = () => ({ settings() {}, collection, async runTransaction(fn, options) {
    const writes = [];
    if (options) attempts.push(options.maxAttempts);
    const result = await fn({
      get: (ref) => ref.get(),
      set: (ref, data) => writes.push(() => rows.set(ref.key, data)),
      update: (ref, data) => writes.push(() => rows.set(ref.key, { ...rows.get(ref.key), ...data })),
    });
    if (options && aborts.length) throw Object.assign(new Error('simulated contention'), { code: aborts.shift() });
    writes.forEach((write) => write());
    return result;
  } });
  let game;
  try { ({ game } = require(path.join(lib, 'index.js'))); } finally { firestore.getFirestore = getFirestore; }
  async function post(data) {
    const res = new EventEmitter();
    const response = {};
    res.status = (status) => { response.status = status; return res; };
    res.set = () => res;
    res.json = (body) => { response.body = body; res.emit('finish'); };
    await game({ method: 'POST', headers: {}, get: () => undefined, body: { code, token, ...data } }, res);
    return response;
  }
  const roomKey = 'zd_rooms/room';
  const gameKey = 'zd_games/room';
  const room = (pace, status = 'lobby') => rows.set(roomKey, { code, pace, status, storyteller: false });
  const expectReload = { status: 409, body: { error: 'Please reload the page to join this room (new version).' } };
  room('table');
  assert.deepEqual(await post({ action: 'join', name: 'Stale' }), expectReload);
  assert.deepEqual(await post({ action: 'start' }), expectReload);
  room('table', 'playing');
  const debate = forced('table');
  engine.nominate(debate, 'a', 'b', T0);
  rows.set(gameKey, { state: debate });
  const callVote = { action: 'act', move: 'call_vote' };
  assert.deepEqual(await post(callVote), expectReload);
  check('table join, start and act require a current client', () => {
    assert.equal(rows.get(gameKey).state.phase, 'debate');
  });

  aborts.push(10, 'aborted');
  attempts.length = 0;
  const raced = await post({ ...callVote, clientVersion: 2 });
  check('expired debate call_vote succeeds after two single-attempt contention retries', () => {
    assert.deepEqual(attempts, [1, 1, 1]);
    assert.equal(raced.status, 200);
    assert.equal(raced.body.game.phase, 'vote');
    assert.equal(rows.get(gameKey).state.phase, 'vote');
    assert.equal(rows.get(gameKey).state.log.filter((line) => line === 'Debate time is up. Voting opens.').length, 1);
  });

  const terminal = forced('table');
  terminal.exploitCount = 3;
  toVote(terminal, 'e');
  voteAll(terminal, true, T0 + 30_000);
  rows.set(gameKey, { state: terminal });
  aborts.push(10);
  attempts.length = 0;
  const sealed = await post({ action: 'snapshot' });
  check('contended deadline returns the stored sealed ballots after a single attempt', () => {
    assert.deepEqual(attempts, [1]);
    assert.equal(sealed.status, 200);
    assert.equal(sealed.body.game.phase, 'vote_reveal');
    assert.equal(sealed.body.game.lastVotes, null);
  });
  const nudge = await post({ action: 'nudge', playerId: 'b' });
  check('nudge commits a terminal deadline before reporting no active phase', () => {
    assert.deepEqual(nudge, { status: 400, body: { error: 'There is no active phase to nudge in.' } });
    assert.equal(rows.get(gameKey).state.phase, 'game_over');
    assert.equal(rows.get(roomKey).winCount, 1);
  });

  room('quick');
  const joined = await post({ action: 'join', name: 'Legacy' });
  const started = await post({ action: 'start' });
  rows.set(gameKey, { state: forced('quick') });
  const acted = await post({ action: 'act', move: 'nominate', playerId: 'b' });
  check('quick room join, start and act still work without clientVersion', () => {
    assert.equal(joined.status, 200);
    assert.equal(started.status, 200);
    assert.equal(acted.status, 200);
    assert.equal(acted.body.game.phase, 'vote');
  });
}

checkGameRequests().then(() => console.log(`\n${passed} checks passed`)).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
