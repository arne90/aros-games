import { CATALOG, OPTION_FIELDS, getItem, type Item, type Layer } from '@catalog';
import type { Equip } from './types';
import { isHeadgearHidden } from './avatarArchetypes';

export * from '@catalog';

export function itemFor(layer: Layer, id?: string): Item | undefined {
  return id === undefined ? undefined : getItem(id, layer);
}

export function canWear(item: Pick<Item, 'id' | 'price' | 'unlock'>, owned: ReadonlySet<string>): boolean {
  return owned.has(item.id) || (item.price === 0 && !item.unlock);
}

export type RandomizeScope = 'everything' | 'clothing' | 'face';

// Exhaustive on Equip: adding a wearable option requires choosing its scope.
const GROUPS = {
  base: 'everything', body: 'everything', skin: 'everything', age: 'everything',
  backdrop: 'everything', glow: 'everything', frame: 'everything', title: 'everything',
  outfit: 'clothing', pattern: 'clothing', head: 'clothing', held: 'clothing',
  outfitTint: 'clothing', clothingGraphic: 'clothing',
  eyes: 'face', eyeShape: 'face', eyeColor: 'face', eyeColorLeft: 'face', eyeColorRight: 'face',
  mouth: 'face', brows: 'face', faceMark: 'face', hair: 'face', hairTint: 'face',
  makeup: 'face', beard: 'face', beardTint: 'face', earrings: 'face',
} satisfies Record<keyof Equip, RandomizeScope>;

const pick = <T>(values: readonly T[]): T | undefined => values[Math.floor(Math.random() * values.length)];

export function randomizeLook(equip: Equip, owned: ReadonlySet<string>, scope: RandomizeScope = 'everything'): Equip {
  const inScope = (field: keyof Equip) => scope === 'everything' || GROUPS[field] === scope;
  const availableByLayer = new Map<Layer, string[]>();
  for (const item of CATALOG) {
    if (!inScope(item.layer) || !canWear(item, owned)) continue;
    const items = availableByLayer.get(item.layer) ?? [];
    items.push(item.id);
    availableByLayer.set(item.layer, items);
  }
  const next = { ...equip };
  for (const [layer, items] of availableByLayer) {
    if (layer === 'head') continue;
    const candidates = layer === 'hair' && !inScope('head')
      ? items.filter((id) => !isHeadgearHidden(id, equip.head)) : items;
    const choice = pick(candidates);
    if (choice !== undefined) next[layer] = choice;
  }
  const headgear = availableByLayer.get('head');
  if (headgear) next.head = pick(headgear.filter((id) => !isHeadgearHidden(next.hair, id))) ?? next.head;
  for (const field of Object.keys(OPTION_FIELDS) as (keyof typeof OPTION_FIELDS)[]) {
    if (!inScope(field)) continue;
    const values: string[] = OPTION_FIELDS[field];
    const candidates = field === 'eyeColorRight' && next.eyeColor === 'heterochromia'
      ? values.filter((id) => id !== next.eyeColorLeft) : values;
    const choice = pick(candidates);
    if (choice !== undefined) next[field] = choice;
  }
  return next;
}

/** Shell tint by tier, separate from the scanned reward rarity. */
export const CACHE_TIER_COLOR = { leaked: '#5eead4', encrypted: '#7dd3fc', blackbox: '#c4b5fd', zeroday: '#fcd34d' } as const;

/** Palette for the cache's sequential rarity scan and reward card. */
export const CACHE_GLOW = {
  common: '#e2e8f0',
  rare: '#60a5fa',
  epic: '#c084fc',
  legendary: '#fbbf24',
} as const;

export const RARITY_STYLE = {
  common: { label: 'Common', tile: 'border-slate-600', text: 'text-slate-300' },
  rare: { label: 'Rare', tile: 'border-sky-500/70', text: 'text-sky-300' },
  epic: { label: 'Epic', tile: 'border-fuchsia-500/70', text: 'text-fuchsia-300' },
  legendary: { label: 'Legendary', tile: 'border-amber-400/80', text: 'text-amber-300' },
} as const;
