/*
 * catalog.ts — single source of truth for Zero Day cosmetics, rarity and
 * achievements. Dependency-free TypeScript: it is compiled by the Cloud
 * Function AND imported by the web client through the `@catalog` alias, so it
 * must never import anything (no Node, no Firebase, no DOM).
 *
 * Item ids are globally unique except the literal 'none', which exists as the
 * "nothing equipped" entry of several layers. Existing ids are invariant:
 * players already own them.
 */

export type Layer =
  | 'base' | 'hair' | 'head' | 'eyes' | 'outfit' | 'held'
  | 'pattern' | 'faceMark' | 'frame' | 'title' | 'glow' | 'backdrop';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type AchievementId =
  | 'first_win' | 'wins_5' | 'root_win' | 'revoke_root' | 'games_10' | 'games_25'
  | 'win_10p' | 'patches_10' | 'practice_5';

export interface Item {
  id: string;
  name: string; // for layer 'title' this is the nameplate text shown under the player's name
  layer: Layer;
  price: number; // BTC; 0 = free, ignored when `unlock` is set
  rarity: Rarity;
  unlock?: AchievementId; // earned by an achievement, never purchasable
  animated?: boolean; // legendary flair; animate only in wardrobe/lobby/game-over, static in the seat grid
}

/** Layers that hold a catalog item id (everything else on Equip is an option field). */
export const LAYERS: Layer[] = ['base', 'hair', 'head', 'eyes', 'outfit', 'held', 'pattern', 'faceMark', 'frame', 'title', 'glow', 'backdrop'];
/** The four layers added in Phase 2. */
export const FLAIR_LAYERS: Layer[] = ['frame', 'title', 'glow', 'backdrop'];

export const RARITIES: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

type CacheTierSpec = { name: string; price: number; odds: Record<Rarity, number> };
/** Odds are integer percentages before pity. */
export const CACHE_TIERS = {
  leaked: { name: 'Leaked Cache', price: 40, odds: { common: 80, rare: 18, epic: 2, legendary: 0 } },
  encrypted: { name: 'Encrypted Cache', price: 100, odds: { common: 55, rare: 33, epic: 10, legendary: 2 } },
  blackbox: { name: 'Black-Box Cache', price: 250, odds: { common: 20, rare: 45, epic: 28, legendary: 7 } },
  zeroday: { name: 'Zero-Day Cache', price: 600, odds: { common: 0, rare: 25, epic: 50, legendary: 25 } },
} as const satisfies Record<string, CacheTierSpec>;

export type CacheTier = keyof typeof CACHE_TIERS;
export type CacheInventory = Record<CacheTier, number>;
export const WELCOME_CACHE_TIER = 'leaked' satisfies CacheTier;
export const CACHE_TIER_IDS = Object.keys(CACHE_TIERS) as CacheTier[];
export const PITY_THRESHOLD = 8;
export const CACHE_HISTORY_LIMIT = 20;
export const DUPLICATE_BYTES: Record<Rarity, number> = { common: 5, rare: 20, epic: 60, legendary: 200 };
const CRAFT_PRICES: Record<Rarity, number> = { common: 40, rare: 150, epic: 450, legendary: 1500 };
const DIRECT_PRICES: Record<Rarity, number> = { common: 120, rare: 400, epic: 1200, legendary: 3000 };
export const craftPriceOf = (rarity: Rarity) => CRAFT_PRICES[rarity];
export const directPriceOf = (rarity: Rarity) => DIRECT_PRICES[rarity];

export function isCacheTier(value: unknown): value is CacheTier {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CACHE_TIERS, value);
}

export function cacheWeights(tier: CacheTier, pity: number, odds: Record<Rarity, number> = CACHE_TIERS[tier].odds): Record<Rarity, number> {
  return tier !== 'leaked' && pity >= PITY_THRESHOLD - 1 ? { ...odds, common: 0, rare: 0 } : odds;
}

export interface CacheDrop {
  itemId: string;
  rarity: Rarity;
  duplicate: boolean;
  bytes: number;
  newPity: number;
}

export type CacheHistoryEntry = CacheDrop & { tier: CacheTier; at: number };

/** Default rarity of an item from its price (used for all pre-existing items). */
function rarityForPrice(price: number): Rarity {
  if (price <= 30) return 'common';
  if (price <= 75) return 'rare';
  if (price <= 150) return 'epic';
  return 'legendary';
}

function it(
  layer: Layer,
  id: string,
  name: string,
  price: number,
  extra: { rarity?: Rarity; unlock?: AchievementId; animated?: boolean } = {},
): Item {
  // Preserve old rarity assignments while replacing the price of every paid item.
  const rarity = extra.rarity ?? rarityForPrice(price);
  const item: Item = { id, name, layer, rarity, price: price === 0 || extra.unlock ? 0 : directPriceOf(rarity) };
  if (extra.unlock) item.unlock = extra.unlock;
  if (extra.animated) item.animated = true;
  return item;
}

export const CATALOG: Item[] = [
  // bases
  it('base', 'generic', 'Bootcamper', 0),
  it('base', 'frontend', 'Pixel Pusher', 0),
  it('base', 'sysadmin', 'Necktie', 0),
  it('base', 'hipster', 'Java Hipster', 0),
  it('base', 'backend', 'API Hermit', 40),
  it('base', 'devops', 'Shell Wizard', 80),
  it('base', 'sre', 'Pager Bearer', 80),
  it('base', 'game', 'Shader Nerd', 120),
  it('base', 'qa', 'QA Ghost', 40),
  it('base', 'data', 'Data Scientist', 60),
  it('base', 'crypto', 'Blockchain Bro', 150),
  it('base', 'ai', 'AI Whisperer', 100),
  it('base', 'tenx', '10x Legend', 200),
  it('base', 'legacy', 'Legacy Maintainer', 100),
  it('base', 'indie', 'Indie Hacker', 60),
  it('base', 'basement', 'Basement Dweller', 0),
  // hair
  it('hair', 'none', 'Clean Dome', 0),
  it('hair', 'short', 'Classic Short', 0),
  it('hair', 'buzz', 'Buzz Cut', 0),
  it('hair', 'sidepart', 'Side Part', 0),
  it('hair', 'widow', "Widow's Peak", 0),
  it('hair', 'receding', 'Bald Top', 0),
  it('hair', 'professor', 'Professor', 15),
  it('hair', 'round', 'Short Round', 0),
  it('hair', 'wavy', 'Short Waves', 0),
  it('hair', 'curly', 'Short Curls', 0),
  it('hair', 'shaggy', 'Shaggy', 0),
  it('hair', 'mullet', 'Mullet', 20),
  it('hair', 'frizzle', 'Frizz', 10),
  it('hair', 'bob', 'Bob', 0),
  it('hair', 'blunt', 'Blunt Bangs', 0),
  it('hair', 'shoulder', 'Shoulder Length', 0),
  it('hair', 'long', 'Long Straight', 0),
  it('hair', 'sleek', 'Sleek Long', 0),
  it('hair', 'strand', 'Tucked Long', 0),
  it('hair', 'waves', 'Long Waves', 0),
  it('hair', 'curls', 'Long Curls', 0),
  it('hair', 'afro', 'Afro', 0),
  it('hair', 'afroband', 'Afro + Band', 10),
  it('hair', 'bun', 'Top Knot', 0),
  it('hair', 'locs', 'Long Locs', 0),
  it('hair', 'dread', 'Twists', 20),
  it('hair', 'flowers', 'Flower Crown', 25),
  it('hair', 'mohawk', 'Mohawk', 25),
  // hair (Phase 2): avataaars tops
  it('hair', 'shavedsides', 'Shaved Sides', 15),
  it('hair', 'bighair', 'Big Hair', 25),
  it('hair', 'dreads2', 'Thick Dreads', 20),
  // headgear
  it('head', 'none', 'Bare Head', 0),
  it('head', 'hijab', 'Hijab', 0),
  it('head', 'turban', 'Turban', 0),
  it('head', 'beanie', 'Beanie', 15),
  it('head', 'cap', 'Cap', 15),
  it('head', 'bandana', 'Bandana', 20),
  it('head', 'vr', 'VR Headset', 60),
  it('head', 'headphones', 'Headphones', 30),
  it('head', 'crown', 'Crown', 150),
  it('head', 'halo', 'Halo', 150),
  it('head', 'catears', 'Streamer Ears', 0),
  it('head', 'hardhat', 'Prod Hard Hat', 25),
  it('head', 'propeller', 'Propeller Cap', 40),
  it('head', 'fedora', "M'Lady Fedora", 35),
  it('head', 'wizard', 'Regex Wizard', 90),
  // headgear (Phase 2)
  it('head', 'winterhat1', 'Winter Beanie', 20),
  it('head', 'winterhat2', 'Pom-Pom Hat', 20),
  it('head', 'winterhat3', 'Ski Hat', 25),
  it('head', 'winterhat4', 'Earflap Hat', 25),
  it('head', 'tinfoil', 'Tinfoil Hat', 35),
  it('head', 'hackermask', 'Hacker Mask', 70),
  it('head', 'beret', 'Red Team Beret', 30),
  it('head', 'buckethat', 'Packet Bucket Hat', 30),
  it('head', 'gogglecap', 'Workshop Goggles', 60),
  it('head', 'cathedral', 'Spiked Tiara', 100),
  it('head', 'astralhorns', 'Astral Horns', 200),
  it('head', 'satellite', 'Satellite Uplink', 100),
  // eyewear
  it('eyes', 'none', 'Bare Eyes', 0),
  it('eyes', 'glasses', 'Glasses', 10),
  it('eyes', 'shades', 'Shades', 25),
  it('eyes', 'visor', 'Cyber Visor', 50),
  it('eyes', 'eyepatch', 'Eyepatch', 35),
  it('eyes', 'roundspecs', 'Round Specs', 0),
  it('eyes', 'clearframes', 'Clear Frames', 0),
  it('eyes', 'wayfarers', 'Wayfarers', 20),
  it('eyes', 'retro', 'Retro Shades', 30),
  it('eyes', 'monocle', 'Monocle', 45),
  it('eyes', 'pixel', 'Deal-With-It Pixels', 80),
  // outfits
  it('outfit', 'hoodie', 'Hoodie', 0),
  it('outfit', 'scoop', 'Scoop Neck', 0),
  it('outfit', 'vneck', 'V-Neck', 0),
  it('outfit', 'pockettee', 'Pocket Tee', 0),
  it('outfit', 'overall', 'Overalls', 15),
  it('outfit', 'blazer', 'Blazer', 30),
  it('outfit', 'tshirt', 'sudo Tee', 20),
  it('outfit', 'flannel', 'Flannel', 20),
  it('outfit', 'labcoat', 'Lab Coat', 60),
  it('outfit', 'skulltee', 'Black Hat Tee', 0),
  it('outfit', 'turtleneck', 'Visionary Turtleneck', 40),
  it('outfit', 'vest', 'Founder Vest', 50),
  it('outfit', 'suit', 'Exec Suit', 70),
  // outfits (Phase 2): avataaars clothing; `graphictee` uses the clothingGraphic option
  it('outfit', 'blazersweater', 'Blazer + Sweater', 35),
  it('outfit', 'collarsweater', 'Collar Sweater', 25),
  it('outfit', 'graphictee', 'Graphic Tee', 25),
  it('outfit', 'crewneck', 'Crew Neck', 15),
  it('outfit', 'circuithoodie', 'Circuit Hoodie', 100),
  it('outfit', 'trenchcoat', 'Incognito Trench', 60),
  it('outfit', 'bomber', 'Flight Bomber', 30),
  it('outfit', 'fieldlabcoat', 'Field Lab Coat', 60),
  it('outfit', 'tracksuit', 'Speedrun Tracksuit', 30),
  it('outfit', 'kimono', 'Midnight Kimono', 100),
  it('outfit', 'armoredvest', 'Mainframe Armor', 200),
  it('outfit', 'ribbedneck', 'Ribbed Turtleneck', 30),
  it('outfit', 'pinstripesuit', 'Executive Three-Piece', 100),
  it('outfit', 'leatherjacket', 'Black-Ice Leather', 200),
  // Outfit patterns and face marks can be equipped independently.
  it('pattern', 'none', 'No Pattern', 0),
  it('pattern', 'microdots', 'Microdots', 0),
  it('pattern', 'chevrons', 'Tonal Chevrons', 0),
  it('pattern', 'stripes', 'Signal Stripes', 30),
  it('pattern', 'camo', 'Urban Camo', 60),
  it('pattern', 'glitch', 'Glitch Weave', 100),
  it('faceMark', 'none', 'No Face Mark', 0),
  it('faceMark', 'beautymark', 'Beauty Mark', 0),
  it('faceMark', 'cheekstripe', 'Cheek Stripe', 0),
  it('faceMark', 'scar', 'Cheek Scar', 30),
  it('faceMark', 'freckles', 'Freckles', 30),
  it('faceMark', 'facepaint', 'Raid Face Paint', 60),
  it('faceMark', 'cybertattoo', 'Cyber Tattoo', 100),
  // held items
  it('held', 'none', 'Empty Hands', 0),
  it('held', 'coffee', 'Coffee', 10),
  it('held', 'phone', 'Phone', 15),
  it('held', 'energy', 'Energy Drink', 25),
  it('held', 'rubberduck', 'Rubber Duck', 50),
  it('held', 'wrench', 'Wrench', 40),
  it('held', 'laptop', 'Laptop', 75),
  it('held', 'usb', 'Mystery USB', 0),
  it('held', 'pizza', 'Cold Pizza', 15),
  it('held', 'floppy', 'Floppy Disk', 20),
  it('held', 'boba', 'Boba Tea', 25),
  it('held', 'keyboard', 'Mech Keyboard', 90),
  // held items (Phase 2): SVG overlays
  it('held', 'solderiron', 'Soldering Iron', 45),
  it('held', 'serverrack', 'Server-Rack Backpack', 140),
  it('held', 'keytester', 'Switch Tester', 25),
  it('held', 'devboard', 'Blink Board', 40),
  it('held', 'ethernet', 'Emergency Ethernet', 20),
  it('held', 'trophy', 'First Blood Trophy', 0, { rarity: 'rare', unlock: 'first_win' }),

  // frames: card border around the avatar
  it('frame', 'none', 'No Frame', 0),
  it('frame', 'framesteel', 'Brushed Steel', 30),
  it('frame', 'frameneon', 'Neon Tube', 70),
  it('frame', 'framecircuit', 'Circuit Board', 90),
  it('frame', 'framegold', 'Gold Plated', 150),
  it('frame', 'frameglitch', 'Glitch Frame', 500, { rarity: 'legendary', animated: true }),
  it('frame', 'framebug', 'Bug Bounty', 0, { rarity: 'rare', unlock: 'first_win' }),
  it('frame', 'framelaurel', 'Laurel Wreath', 0, { rarity: 'epic', unlock: 'wins_5' }),
  it('frame', 'frameroot', 'Root Shell', 0, { rarity: 'epic', unlock: 'root_win' }),
  it('frame', 'frameterminal', 'Terminal Window', 0, { rarity: 'rare', unlock: 'games_10' }),
  // titles: nameplate under the player's name (item name = displayed text)
  it('title', 'none', 'No Title', 0),
  it('title', 'titlekiddie', 'Script Kiddie', 20),
  it('title', 'titlepatchtue', 'Patch Tuesday', 30),
  it('title', 'titlecaffeine', 'Caffeine Powered', 40),
  it('title', 'titleyolo', 'Deploys on Fridays', 75),
  it('title', 'titleholo', 'Holographic Hacker', 500, { rarity: 'legendary', animated: true }),
  it('title', 'titlesparring', 'Sparring Partner', 0, { rarity: 'common', unlock: 'practice_5' }),
  it('title', 'titlestandup', 'Standup Regular', 0, { rarity: 'common', unlock: 'games_10' }),
  it('title', 'titlekernel', 'Kernel Panic Survivor', 0, { rarity: 'rare', unlock: 'games_25' }),
  it('title', 'titlepatcher', 'Patch Master', 0, { rarity: 'rare', unlock: 'patches_10' }),
  it('title', 'titlerevoker', 'Access Denied', 0, { rarity: 'epic', unlock: 'revoke_root' }),
  it('title', 'titleroot', 'Root of All Evil', 0, { rarity: 'epic', unlock: 'root_win' }),
  it('title', 'titlelegend', 'Zero Day Legend', 0, { rarity: 'legendary', unlock: 'win_10p' }),
  it('title', 'titleseniorintern', 'Senior Intern', 0),
  it('title', 'titlefullstack', 'Full-Stack', 30),
  it('title', 'titleprompt', 'Prompt Engineer', 30),
  it('title', 'titlerubberduck', 'Rubber Duck', 0),
  it('title', 'titleworkslocal', 'Works on my machine', 25),
  it('title', 'titlesysadmin', 'Sysadmin', 30),
  it('title', 'titlesre', 'SRE On-Call', 40),
  it('title', 'titlepentester', 'Pentester', 45),
  it('title', 'titleredteam', 'Red Teamer', 45),
  it('title', 'titleblueteam', 'Blue Teamer', 45),
  it('title', 'titlelegacy', 'Legacy Maintainer', 50),
  it('title', 'titlesocial', 'Social Engineer', 60),
  it('title', 'titlebugbounty', 'Bug Bounty Hunter', 0, { rarity: 'rare', unlock: 'first_win' }),
  it('title', 'titlestaff', 'Staff Engineer', 80),
  it('title', 'titlelead', 'Tech Lead', 80),
  it('title', 'titledevsecops', 'DevSecOps', 90),
  it('title', 'titlekernelhacker', 'Kernel Hacker', 100),
  it('title', 'titlecrypto', 'Cryptographer', 100),
  it('title', 'titleincident', 'Incident Commander', 0, { rarity: 'epic', unlock: 'revoke_root' }),
  it('title', 'titleprincipal', 'Principal Engineer', 160),
  it('title', 'titlecto', 'CTO', 160),
  it('title', 'titleciso', 'CISO', 160),
  it('title', 'title10x', '10x Developer', 175),
  it('title', 'titlezerocool', 'Zero Cool', 180),
  it('title', 'titlerootaccess', 'Root Access', 0, { rarity: 'legendary', unlock: 'root_win' }),
  // glows: seat ring colour / effect
  it('glow', 'none', 'No Glow', 0),
  it('glow', 'glowgreen', 'Terminal Green', 25),
  it('glow', 'glowcyan', 'Cyan Pulse', 30),
  it('glow', 'glowred', 'Red Alert', 40),
  it('glow', 'glowpurple', 'Ultraviolet', 60),
  it('glow', 'glowgold', 'Gold Standard', 120),
  it('glow', 'glowhalo', 'Pulsing Halo', 450, { rarity: 'legendary', animated: true }),
  it('glow', 'glowember', 'Ember', 0, { rarity: 'rare', unlock: 'games_25' }),
  it('glow', 'glowalert', 'Incident Response', 0, { rarity: 'epic', unlock: 'revoke_root' }),
  // backdrops: override of the archetype backdrop scene
  it('backdrop', 'none', 'Default Scene', 0),
  it('backdrop', 'bdworkbench', 'Workbench', 0),
  it('backdrop', 'bdgrid', 'Blueprint Grid', 30),
  it('backdrop', 'bdstars', 'Night Sky', 60),
  it('backdrop', 'bdserver', 'Server Room', 80),
  it('backdrop', 'bdsunset', 'Synthwave Sunset', 140),
  it('backdrop', 'bdmatrix', 'Matrix Rain', 600, { rarity: 'legendary', animated: true }),
  it('backdrop', 'bdcrt', 'CRT Glow', 0, { rarity: 'rare', unlock: 'games_25' }),
];

/** Only paid, non-achievement cosmetics can come from the cache economy. */
export const isCacheItem = (item: Pick<Item, 'price' | 'unlock'>): boolean => item.price > 0 && !item.unlock;
const CACHE_POOL = RARITIES.map((rarity) => CATALOG.filter((item) => item.rarity === rarity && isCacheItem(item)));

/** rng(max) returns a uniform integer in [0, max), just like crypto.randomInt. */
export function rollCache(tier: CacheTier, owned: ReadonlySet<string>, pity: number, rng: (max: number) => number): CacheDrop {
  const weights = cacheWeights(tier, pity);
  let roll = rng(RARITIES.reduce((sum, rarity) => sum + weights[rarity], 0));
  const index = RARITIES.findIndex((rarity) => (roll -= weights[rarity]) < 0);
  const rarity = RARITIES[index];
  const pool = CACHE_POOL[index];
  const itemId = pool[rng(pool.length)].id;
  const duplicate = owned.has(itemId);
  return {
    itemId, rarity, duplicate, bytes: duplicate ? DUPLICATE_BYTES[rarity] : 0,
    // Leaked caches neither advance nor reset pity, so a lucky cheap open never costs saved progress.
    newPity: tier === 'leaked' ? pity : rarity === 'epic' || rarity === 'legendary' ? 0 : pity + 1,
  };
}

// ---- lookups --------------------------------------------------------------

const BY_LAYER_ID = new Map<string, Item>(CATALOG.map((i) => [`${i.layer}:${i.id}`, i]));
// Non-'none' ids are globally unique, so id alone resolves; 'none' resolves to the first layer that has it.
const BY_ID = new Map<string, Item>();
for (const i of CATALOG) if (!BY_ID.has(i.id)) BY_ID.set(i.id, i);

export function itemsByLayer(layer: Layer): Item[] {
  return CATALOG.filter((i) => i.layer === layer);
}
/** Item by id (optionally disambiguated by layer, needed only for 'none'). */
export function getItem(id: string, layer?: Layer): Item | undefined {
  return layer ? BY_LAYER_ID.get(`${layer}:${id}`) : BY_ID.get(id);
}
export function priceOf(id: string): number {
  return BY_ID.get(id)?.price ?? Infinity;
}
export function rarityOf(id: string): Rarity {
  return BY_ID.get(id)?.rarity ?? 'common';
}
/** Ids of free, non-achievement items (everyone owns these implicitly). */
export const FREE_ITEMS = new Set(CATALOG.filter((i) => i.price === 0 && !i.unlock).map((i) => i.id));
/** Free catalog items to seed on a fresh wallet; older wallets can wear them implicitly. */
export const STARTER_ITEMS = [...FREE_ITEMS];
/** Ids that only an achievement can grant. */
export const UNLOCK_ITEMS = new Set(CATALOG.filter((i) => i.unlock).map((i) => i.id));
export function isUnlockItem(id: string): boolean {
  return UNLOCK_ITEMS.has(id);
}
/** Allowed ids per layer, as the server validates them. */
export const SHOP: Record<Layer, string[]> = Object.fromEntries(
  LAYERS.map((l) => [l, itemsByLayer(l).map((i) => i.id)]),
) as Record<Layer, string[]>;
export const SHOP_PRICES: Record<string, number> = Object.fromEntries(
  CATALOG.filter((i) => !i.unlock).map((i) => [i.id, i.price]),
);

// ---- option fields (not items: free, any valid value) ----------------------

export const HAIR_TINTS = [
  'black', 'brown', 'blond', 'red', 'gray', 'blue', 'green', 'pink',
  'platinum', 'white', 'neonpink', 'neonblue', 'neongreen', 'lavender', 'mint', 'peach',
];
export const OUTFIT_TINTS = [
  'slate', 'emerald', 'navy', 'maroon', 'teal', 'charcoal', 'sand',
  'crimson', 'gold', 'neonpink', 'neonblue', 'neonlime', 'lavender', 'mint', 'peach',
];
/** tone1-6 are the original tones; tone7-10 are new (porcelain, olive, ebony, ruddy). */
export const SKIN_TONES = ['tone1', 'tone2', 'tone3', 'tone4', 'tone5', 'tone6', 'tone7', 'tone8', 'tone9', 'tone10'];
export const EYE_COLORS = ['brown', 'blue', 'green', 'hazel', 'gray', 'amber', 'violet', 'crimson', 'cyan', 'cyberRed'];
export const CLOTHING_GRAPHICS = ['bat', 'bear', 'cumbia', 'deer', 'diamond', 'hola', 'pizza', 'resist', 'skull', 'skullOutline'];

/** Option fields on Equip besides the catalog layers: field -> allowed values. */
export const OPTION_FIELDS = {
  skin: SKIN_TONES,
  hairTint: HAIR_TINTS,
  outfitTint: OUTFIT_TINTS,
  eyeColor: ['default', ...EYE_COLORS, 'heterochromia'],
  eyeColorLeft: EYE_COLORS,
  eyeColorRight: EYE_COLORS,
  clothingGraphic: CLOTHING_GRAPHICS, // used when outfit === 'graphictee'
  beard: ['none', 'stubble', 'full', 'majestic', 'fancy', 'walrus'],
  beardTint: HAIR_TINTS,
  eyeShape: ['default', 'happy', 'squint', 'side', 'wink', 'surprised', 'closed', 'eyeRoll', 'hearts', 'winkWacky', 'cry', 'xDizzy'],
  brows: ['defaultNatural', 'raisedExcitedNatural', 'flatNatural', 'upDownNatural', 'sadConcernedNatural', 'frownNatural', 'angryNatural', 'unibrowNatural'],
  mouth: ['smile', 'default', 'twinkle', 'serious', 'tongue', 'grimace', 'concerned', 'disbelief', 'eating', 'sad', 'screamOpen'],
  makeup: ['none', 'lashes', 'blush', 'glam'],
  earrings: ['none', 'studs', 'hoops', 'pearls'],
  age: ['0', '1', '2', '3', '4'],
  body: ['m', 'f'],
} satisfies Record<string, string[]>;

export const LAYER_DEFAULTS: Record<Layer, string> = {
  base: 'generic', hair: 'short', head: 'none', eyes: 'none', outfit: 'hoodie', held: 'none', pattern: 'none', faceMark: 'none',
  frame: 'none', title: 'none', glow: 'none', backdrop: 'none',
};

const LEGACY_HAIR_HEADWEAR = new Set(['hijab', 'turban']);

/**
 * Legacy-only migration: hijab and turban used to live in the hair layer. Moves
 * them to head (overriding any old head) and resets hair to its default. Does
 * not mutate the input and does no ownership filtering.
 */
export function normalizeLegacyEquip(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  if (typeof src.hair === 'string' && LEGACY_HAIR_HEADWEAR.has(src.hair)) {
    return { ...src, head: src.hair, hair: LAYER_DEFAULTS.hair };
  }
  return { ...src };
}

/**
 * Validate an Equip blob: every layer falls back to its default unless the
 * item exists in that layer and is owned or free; option fields are kept only
 * if the value is allowed.
 */
export function sanitizeEquip(raw: unknown, owned: Set<string>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  const src = normalizeLegacyEquip(raw);
  for (const layer of LAYERS) {
    const val = src[layer];
    if (typeof val === 'string' && SHOP[layer].includes(val) && (owned.has(val) || FREE_ITEMS.has(val))) {
      out[layer] = val;
    } else {
      out[layer] = LAYER_DEFAULTS[layer];
    }
  }
  for (const [field, allowed] of Object.entries(OPTION_FIELDS)) {
    const val = src[field];
    if (typeof val === 'string' && allowed.includes(val)) out[field] = val;
  }
  return out;
}

// ---- stats & achievements ---------------------------------------------------

export interface Stats {
  games: number;
  wins: number;
  rootWins: number; // wins while holding the Root role
  rootRevokes: number; // games where this player (as Team Lead) revoked the Root
  patchesEnacted: number; // patches enacted by teams this player was Lead or Architect of
  practiceGames: number; // games that included bots (also counted in games)
  bigWins: number; // wins at a 10-player table (practice games with bots do not count)
}

export function emptyStats(): Stats {
  return { games: 0, wins: 0, rootWins: 0, rootRevokes: 0, patchesEnacted: 0, practiceGames: 0, bigWins: 0 };
}

/** Coerce whatever is stored on a wallet doc into a full Stats object. */
export function normalizeStats(raw: unknown): Stats {
  const out = emptyStats();
  if (raw && typeof raw === 'object') {
    for (const k of Object.keys(out) as (keyof Stats)[]) {
      const v = Number((raw as Record<string, unknown>)[k]);
      out[k] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    }
  }
  return out;
}

export interface Achievement {
  id: AchievementId;
  label: string;
  description: string;
  stat: keyof Stats;
  target: number; // met when stats[stat] >= target
  unlocks: string[]; // item ids granted
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_win', label: 'First Win', description: 'Win a game', stat: 'wins', target: 1, unlocks: ['framebug', 'trophy', 'titlebugbounty'] },
  { id: 'wins_5', label: 'Veteran Winner', description: 'Win 5 games', stat: 'wins', target: 5, unlocks: ['framelaurel'] },
  { id: 'root_win', label: 'Win as Root', description: 'Win a game as the Root', stat: 'rootWins', target: 1, unlocks: ['frameroot', 'titleroot', 'titlerootaccess'] },
  { id: 'revoke_root', label: 'Root Revoker', description: 'Revoke the Root', stat: 'rootRevokes', target: 1, unlocks: ['titlerevoker', 'glowalert', 'titleincident'] },
  { id: 'games_10', label: 'Regular', description: 'Play 10 games', stat: 'games', target: 10, unlocks: ['frameterminal', 'titlestandup'] },
  { id: 'games_25', label: 'Kernel Panic Survivor', description: 'Play 25 games', stat: 'games', target: 25, unlocks: ['titlekernel', 'glowember', 'bdcrt'] },
  { id: 'win_10p', label: 'Full House', description: 'Win a game at a 10-player table (no bots)', stat: 'bigWins', target: 1, unlocks: ['titlelegend'] },
  { id: 'patches_10', label: 'Patch Master', description: 'Enact 10 patches', stat: 'patchesEnacted', target: 10, unlocks: ['titlepatcher'] },
  { id: 'practice_5', label: 'Sparring Partner', description: 'Play 5 practice games', stat: 'practiceGames', target: 5, unlocks: ['titlesparring'] },
];

export function achievementMet(a: Achievement, stats: Stats): boolean {
  return stats[a.stat] >= a.target;
}
/** Progress toward an achievement, for UI ("7/10 games"). `current` is capped at `target`. */
export function achievementProgress(a: Achievement, stats: Stats): { current: number; target: number; done: boolean } {
  return { current: Math.min(stats[a.stat], a.target), target: a.target, done: achievementMet(a, stats) };
}
/** Achievement that grants this item id, if any. */
export function achievementFor(itemId: string): Achievement | undefined {
  const item = BY_ID.get(itemId);
  return item?.unlock ? ACHIEVEMENTS.find((a) => a.id === item.unlock) : undefined;
}

/** What one finished game contributes to a player's stats. */
export interface GameResult {
  won: boolean;
  wasRoot: boolean;
  revokedRoot: boolean;
  patchesEnacted: number;
  practice: boolean;
  players: number;
}

export function applyGameResult(stats: Stats, g: GameResult): Stats {
  return {
    games: stats.games + 1,
    wins: stats.wins + (g.won ? 1 : 0),
    rootWins: stats.rootWins + (g.won && g.wasRoot ? 1 : 0),
    rootRevokes: stats.rootRevokes + (g.revokedRoot ? 1 : 0),
    patchesEnacted: stats.patchesEnacted + g.patchesEnacted,
    practiceGames: stats.practiceGames + (g.practice ? 1 : 0),
    bigWins: stats.bigWins + (g.won && !g.practice && g.players >= 10 ? 1 : 0),
  };
}

/** Achievements met by `stats` that are not already in `have`. */
export function newlyMet(stats: Stats, have: readonly string[]): Achievement[] {
  const seen = new Set(have);
  return ACHIEVEMENTS.filter((a) => !seen.has(a.id) && achievementMet(a, stats));
}

export const BTC_PAYOUT = {
  standard: { win: 100, loss: 25 },
  practice: { win: 10, loss: 5 },
} as const;

/** Compute one participant's wallet progress without Firestore. */
export function grantGameRewards(
  wallet: { stats: Stats; achievements: readonly AchievementId[]; owned: readonly string[] },
  result: GameResult,
) {
  const stats = applyGameResult(wallet.stats, result);
  const earned = newlyMet(stats, wallet.achievements);
  const achievements = [...wallet.achievements, ...earned.map((entry) => entry.id)];
  const owned = new Set(wallet.owned);
  const newUnlocks: string[] = [];
  // Include prior achievements so newly added title rewards reach veteran wallets
  // on their next finished game without awarding the achievement cache again.
  const completed = new Set(achievements);
  for (const { unlocks } of ACHIEVEMENTS.filter(({ id }) => completed.has(id))) {
    for (const id of unlocks) {
      if (owned.has(id)) continue;
      owned.add(id);
      newUnlocks.push(id);
    }
  }
  return { stats, achievements, owned: [...owned], newUnlocks, newCaches: earned.length };
}
