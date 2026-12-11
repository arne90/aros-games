/*
 * Cosmetics catalog: every purchasable item with BTC pricing.
 * Keys mirror the layer fields in characters.tsx.
 * `free` items are available from the start.
 */
export interface Item {
  id: string;
  name: string;
  layer: 'base' | 'hair' | 'head' | 'eyes' | 'outfit' | 'held';
  price: number; // BTC
}

export const CATALOG: Item[] = [
  // bases
  { id: 'generic', name: 'Bootcamper', layer: 'base', price: 0 },
  { id: 'frontend', name: 'Pixel Pusher', layer: 'base', price: 0 },
  { id: 'sysadmin', name: 'Necktie', layer: 'base', price: 0 },
  { id: 'hipster', name: 'Java Hipster', layer: 'base', price: 0 },
  { id: 'backend', name: 'API Hermit', layer: 'base', price: 40 },
  { id: 'devops', name: 'Shell Wizard', layer: 'base', price: 80 },
  { id: 'sre', name: 'Pager Bearer', layer: 'base', price: 80 },
  { id: 'game', name: 'Shader Nerd', layer: 'base', price: 120 },
  { id: 'qa', name: 'QA Ghost', layer: 'base', price: 40 },
  { id: 'data', name: 'Data Scientist', layer: 'base', price: 60 },
  { id: 'crypto', name: 'Blockchain Bro', layer: 'base', price: 150 },
  { id: 'ai', name: 'AI Whisperer', layer: 'base', price: 100 },
  { id: 'tenx', name: '10x Legend', layer: 'base', price: 200 },
  { id: 'legacy', name: 'Legacy Maintainer', layer: 'base', price: 100 },
  { id: 'indie', name: 'Indie Hacker', layer: 'base', price: 60 },
  { id: 'basement', name: 'Basement Dweller', layer: 'base', price: 0 },
  // hair
  { id: 'none', name: 'Clean Dome', layer: 'hair', price: 0 },
  { id: 'short', name: 'Classic Short', layer: 'hair', price: 0 },
  { id: 'buzz', name: 'Buzz Cut', layer: 'hair', price: 0 },
  { id: 'sidepart', name: 'Side Part', layer: 'hair', price: 0 },
  { id: 'widow', name: "Widow's Peak", layer: 'hair', price: 0 },
  { id: 'receding', name: 'Bald Top', layer: 'hair', price: 0 },
  { id: 'professor', name: 'Professor', layer: 'hair', price: 15 },
  { id: 'round', name: 'Short Round', layer: 'hair', price: 0 },
  { id: 'wavy', name: 'Short Waves', layer: 'hair', price: 0 },
  { id: 'curly', name: 'Short Curls', layer: 'hair', price: 0 },
  { id: 'shaggy', name: 'Shaggy', layer: 'hair', price: 0 },
  { id: 'mullet', name: 'Mullet', layer: 'hair', price: 20 },
  { id: 'frizzle', name: 'Frizz', layer: 'hair', price: 10 },
  { id: 'bob', name: 'Bob', layer: 'hair', price: 0 },
  { id: 'blunt', name: 'Blunt Bangs', layer: 'hair', price: 0 },
  { id: 'shoulder', name: 'Shoulder Length', layer: 'hair', price: 0 },
  { id: 'long', name: 'Long Straight', layer: 'hair', price: 0 },
  { id: 'sleek', name: 'Sleek Long', layer: 'hair', price: 0 },
  { id: 'strand', name: 'Tucked Long', layer: 'hair', price: 0 },
  { id: 'waves', name: 'Long Waves', layer: 'hair', price: 0 },
  { id: 'curls', name: 'Long Curls', layer: 'hair', price: 0 },
  { id: 'afro', name: 'Afro', layer: 'hair', price: 0 },
  { id: 'afroband', name: 'Afro + Band', layer: 'hair', price: 10 },
  { id: 'bun', name: 'Top Knot', layer: 'hair', price: 0 },
  { id: 'locs', name: 'Long Locs', layer: 'hair', price: 0 },
  { id: 'dread', name: 'Twists', layer: 'hair', price: 20 },
  { id: 'flowers', name: 'Flower Crown', layer: 'hair', price: 25 },
  { id: 'hijab', name: 'Hijab', layer: 'hair', price: 0 },
  { id: 'turban', name: 'Turban', layer: 'hair', price: 0 },
  { id: 'mohawk', name: 'Mohawk', layer: 'hair', price: 25 },
  // headgear
  { id: 'none', name: 'Bare Head', layer: 'head', price: 0 },
  { id: 'beanie', name: 'Beanie', layer: 'head', price: 15 },
  { id: 'cap', name: 'Cap', layer: 'head', price: 15 },
  { id: 'bandana', name: 'Bandana', layer: 'head', price: 20 },
  { id: 'vr', name: 'VR Headset', layer: 'head', price: 60 },
  { id: 'headphones', name: 'Headphones', layer: 'head', price: 30 },
  { id: 'crown', name: 'Crown', layer: 'head', price: 150 },
  { id: 'halo', name: 'Halo', layer: 'head', price: 150 },
  { id: 'catears', name: 'Streamer Ears', layer: 'head', price: 0 },
  { id: 'hardhat', name: 'Prod Hard Hat', layer: 'head', price: 25 },
  { id: 'propeller', name: 'Propeller Cap', layer: 'head', price: 40 },
  { id: 'fedora', name: "M'Lady Fedora", layer: 'head', price: 35 },
  { id: 'wizard', name: 'Regex Wizard', layer: 'head', price: 90 },
  // eyewear
  { id: 'none', name: 'Bare Eyes', layer: 'eyes', price: 0 },
  { id: 'glasses', name: 'Glasses', layer: 'eyes', price: 10 },
  { id: 'shades', name: 'Shades', layer: 'eyes', price: 25 },
  { id: 'visor', name: 'Cyber Visor', layer: 'eyes', price: 50 },
  { id: 'eyepatch', name: 'Eyepatch', layer: 'eyes', price: 35 },
  { id: 'roundspecs', name: 'Round Specs', layer: 'eyes', price: 0 },
  { id: 'wayfarers', name: 'Wayfarers', layer: 'eyes', price: 20 },
  { id: 'retro', name: 'Retro Shades', layer: 'eyes', price: 30 },
  { id: 'monocle', name: 'Monocle', layer: 'eyes', price: 45 },
  { id: 'pixel', name: 'Deal-With-It Pixels', layer: 'eyes', price: 80 },
  // outfits
  { id: 'hoodie', name: 'Hoodie', layer: 'outfit', price: 0 },
  { id: 'scoop', name: 'Scoop Neck', layer: 'outfit', price: 0 },
  { id: 'vneck', name: 'V-Neck', layer: 'outfit', price: 0 },
  { id: 'overall', name: 'Overalls', layer: 'outfit', price: 15 },
  { id: 'blazer', name: 'Blazer', layer: 'outfit', price: 30 },
  { id: 'tshirt', name: 'sudo Tee', layer: 'outfit', price: 20 },
  { id: 'flannel', name: 'Flannel', layer: 'outfit', price: 20 },
  { id: 'labcoat', name: 'Lab Coat', layer: 'outfit', price: 60 },
  { id: 'skulltee', name: 'Black Hat Tee', layer: 'outfit', price: 0 },
  { id: 'turtleneck', name: 'Visionary Turtleneck', layer: 'outfit', price: 40 },
  { id: 'vest', name: 'Founder Vest', layer: 'outfit', price: 50 },
  { id: 'suit', name: 'Exec Suit', layer: 'outfit', price: 70 },
  // held items
  { id: 'none', name: 'Empty Hands', layer: 'held', price: 0 },
  { id: 'coffee', name: 'Coffee', layer: 'held', price: 10 },
  { id: 'phone', name: 'Phone', layer: 'held', price: 15 },
  { id: 'energy', name: 'Energy Drink', layer: 'held', price: 25 },
  { id: 'rubberduck', name: 'Rubber Duck', layer: 'held', price: 50 },
  { id: 'wrench', name: 'Wrench', layer: 'held', price: 40 },
  { id: 'laptop', name: 'Laptop', layer: 'held', price: 75 },
  { id: 'usb', name: 'Mystery USB', layer: 'held', price: 0 },
  { id: 'pizza', name: 'Cold Pizza', layer: 'held', price: 15 },
  { id: 'floppy', name: 'Floppy Disk', layer: 'held', price: 20 },
  { id: 'boba', name: 'Boba Tea', layer: 'held', price: 25 },
  { id: 'keyboard', name: 'Mech Keyboard', layer: 'held', price: 90 },
];

const BY_ID = new Map(CATALOG.map((i) => [i.id, i]));

export function item(id: string): Item | undefined {
  return BY_ID.get(id);
}

export function priceOf(id: string): number {
  return BY_ID.get(id)?.price ?? Infinity;
}

export const FREE_ITEMS = new Set(CATALOG.filter((i) => i.price === 0).map((i) => i.id));

export const PAYOUT_WIN = 100;
export const PAYOUT_LOSS = 25;
