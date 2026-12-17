import { CATALOG, getItem, type Item, type Layer } from '@catalog';
import type { Equip } from './types';

export * from '@catalog';

export function itemFor(layer: Layer, id?: string): Item | undefined {
  return id === undefined ? undefined : getItem(id, layer);
}

export function canWear(item: Pick<Item, 'id' | 'price' | 'unlock'>, owned: ReadonlySet<string>): boolean {
  return owned.has(item.id) || (item.price === 0 && !item.unlock);
}

export function randomizeLook(equip: Equip, owned: ReadonlySet<string>): Equip {
  const availableByLayer = new Map<Layer, Item[]>();
  for (const item of CATALOG) {
    if (!canWear(item, owned)) continue;
    const items = availableByLayer.get(item.layer) ?? [];
    items.push(item);
    availableByLayer.set(item.layer, items);
  }
  const next = { ...equip };
  for (const [layer, items] of availableByLayer) {
    next[layer] = items[Math.floor(Math.random() * items.length)].id;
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
