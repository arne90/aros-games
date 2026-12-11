import { useMemo } from 'react';
import { buildAvatarSvg } from '@/lib/avatarSvg';

export interface Equip {
  base: string;
  skin: string;
  hair: string;
  head: string;
  eyes: string;
  outfit: string;
  held: string;
  hairTint?: string;
  outfitTint?: string;
  beard?: string;
  beardTint?: string;
  eyeShape?: string;
  brows?: string;
  mouth?: string;
  makeup?: string;
  earrings?: string;
  age?: string;
  body?: string;
}

export const DEFAULT_EQUIP: Equip = {
  base: 'generic',
  skin: 'tone2',
  hair: 'short',
  head: 'none',
  eyes: 'none',
  outfit: 'hoodie',
  held: 'none',
  hairTint: 'black',
  outfitTint: 'slate',
  beard: 'none',
  beardTint: 'black',
  eyeShape: 'default',
  brows: 'defaultNatural',
  mouth: 'smile',
  makeup: 'none',
  earrings: 'none',
  age: '0',
  body: 'm',
};

export function mergeEquip(e: Partial<Equip> | null | undefined): Equip {
  return { ...DEFAULT_EQUIP, ...(e ?? {}) };
}

export const SKINS: Record<string, string> = {
  tone1: '#f6d7b8',
  tone2: '#eab98d',
  tone3: '#d29b6e',
  tone4: '#a9714b',
  tone5: '#7c4a2d',
  tone6: '#5b3420',
};

export const HAIR_COLORS: Record<string, string> = {
  black: '#20232a',
  brown: '#6b4226',
  blond: '#d9a94b',
  red: '#a34a2a',
  gray: '#9aa1ab',
  blue: '#3b6ea5',
  green: '#3f7d4e',
  pink: '#d16a8a',
};

export const OUTFIT_COLORS: Record<string, string> = {
  slate: '#3d4856',
  emerald: '#2f6f4f',
  navy: '#2b3a5c',
  maroon: '#7a2f3a',
  teal: '#22606b',
  charcoal: '#23272e',
  sand: '#b09a6a',
};

export interface CharacterDef {
  id: string;
  name: string;
  blurb: string;
}

export const BASES: CharacterDef[] = [
  { id: 'generic', name: 'Bootcamper', blurb: 'Just here to build cool things.' },
  { id: 'frontend', name: 'Pixel Pusher', blurb: 'Made it responsive. Mostly.' },
  { id: 'sysadmin', name: 'Necktie', blurb: 'Owns every meeting.' },
  { id: 'hipster', name: 'Java Hipster', blurb: 'Enterprises run on it, actually.' },
  { id: 'backend', name: 'API Hermit', blurb: 'Speaks fluent JSON.' },
  { id: 'devops', name: 'Shell Wizard', blurb: 'cron is a lifestyle.' },
  { id: 'sre', name: 'Pager Bearer', blurb: 'Sleeps with one eye open.' },
  { id: 'game', name: 'Shader Nerd', blurb: 'Ask them about frames.' },
  { id: 'qa', name: 'QA Ghost', blurb: 'Works as intended. Cannot reproduce.' },
  { id: 'data', name: 'Data Scientist', blurb: 'It depends on the dataset.' },
  { id: 'indie', name: 'Indie Hacker', blurb: 'Shipping is a habit.' },
  { id: 'legacy', name: 'Legacy Maintainer', blurb: 'Do not touch the mainframe.' },
  { id: 'ai', name: 'AI Whisperer', blurb: 'Have you tried prompting it?' },
  { id: 'crypto', name: 'Blockchain Bro', blurb: 'Wen moon?' },
  { id: 'tenx', name: '10x Legend', blurb: 'Closes tickets from the beach.' },
  { id: 'basement', name: 'Basement Dweller', blurb: "Mom says dinner's ready." },
];

const BASE_IDS = new Set(BASES.map((b) => b.id));

export const HAIR_STYLES = [
  'none', 'short', 'buzz', 'sidepart', 'widow', 'receding', 'professor', 'round', 'wavy', 'curly', 'shaggy', 'mullet', 'frizzle',
  'bob', 'blunt', 'shoulder', 'long', 'sleek', 'strand', 'waves', 'curls', 'afro', 'afroband', 'bun', 'locs', 'dread', 'flowers',
  'hijab', 'turban', 'mohawk',
];
export const HEADGEAR = ['none', 'beanie', 'cap', 'bandana', 'catears', 'hardhat', 'propeller', 'fedora', 'headphones', 'vr', 'wizard', 'crown', 'halo'];
export const EYEWEAR = ['none', 'roundspecs', 'glasses', 'wayfarers', 'shades', 'retro', 'eyepatch', 'monocle', 'visor', 'pixel'];
export const OUTFITS = ['hoodie', 'scoop', 'vneck', 'skulltee', 'overall', 'tshirt', 'flannel', 'turtleneck', 'blazer', 'vest', 'labcoat', 'suit'];
export const HELD_ITEMS = ['none', 'coffee', 'usb', 'phone', 'pizza', 'floppy', 'energy', 'boba', 'wrench', 'rubberduck', 'laptop', 'keyboard'];

export type FaceLayer = 'eyeShape' | 'brows' | 'mouth' | 'beard' | 'makeup' | 'earrings';

export const AGES = [
  { id: '0', name: 'Fresh Grad' }, { id: '1', name: 'Mid-level' }, { id: '2', name: 'Senior' },
  { id: '3', name: 'Principal' }, { id: '4', name: 'Greybeard' },
];

// Body types with a matching free starting look.
export const LOOK_PRESETS: { id: string; name: string; equip: Partial<Equip> }[] = [
  { id: 'm', name: 'Male', equip: { body: 'm', hair: 'short', makeup: 'none', earrings: 'none' } },
  { id: 'f', name: 'Female', equip: { body: 'f', hair: 'shoulder', earrings: 'studs', beard: 'none', outfit: 'scoop' } },
];

export const FACE_OPTIONS: Record<FaceLayer, { id: string; name: string }[]> = {
  eyeShape: [
    { id: 'default', name: 'Focused' }, { id: 'happy', name: 'Happy' }, { id: 'squint', name: 'Squint' },
    { id: 'side', name: 'Side-eye' }, { id: 'wink', name: 'Wink' }, { id: 'surprised', name: 'Wide' },
    { id: 'closed', name: 'Sleepy' }, { id: 'eyeRoll', name: 'Eye Roll' }, { id: 'hearts', name: 'Smitten' },
    { id: 'winkWacky', name: 'Wacky' },
  ],
  brows: [
    { id: 'defaultNatural', name: 'Natural' }, { id: 'raisedExcitedNatural', name: 'Raised' }, { id: 'flatNatural', name: 'Flat' },
    { id: 'upDownNatural', name: 'Skeptical' }, { id: 'sadConcernedNatural', name: 'Worried' }, { id: 'frownNatural', name: 'Frown' },
    { id: 'angryNatural', name: 'Angry' },
  ],
  mouth: [
    { id: 'smile', name: 'Grin' }, { id: 'default', name: 'Calm' }, { id: 'twinkle', name: 'Smirk' },
    { id: 'serious', name: 'Serious' }, { id: 'tongue', name: 'Tongue' }, { id: 'grimace', name: 'Grimace' },
    { id: 'concerned', name: 'Uh-oh' }, { id: 'disbelief', name: 'Disbelief' }, { id: 'eating', name: 'Snacking' },
  ],
  beard: [
    { id: 'none', name: 'Clean Shaven' }, { id: 'stubble', name: 'Stubble' }, { id: 'full', name: 'Full Beard' },
    { id: 'majestic', name: 'Majestic' }, { id: 'fancy', name: 'Fancy Stache' }, { id: 'walrus', name: 'Walrus' },
  ],
  makeup: [
    { id: 'none', name: 'None' }, { id: 'lashes', name: 'Lashes' }, { id: 'blush', name: 'Blush' }, { id: 'glam', name: 'Lashes + Blush' },
  ],
  earrings: [
    { id: 'none', name: 'None' }, { id: 'studs', name: 'Studs' }, { id: 'hoops', name: 'Hoops' }, { id: 'pearls', name: 'Pearls' },
  ],
};

export function CharacterAvatar({ equip, size = 64, className }: {
  equip: Equip;
  size?: number;
  className?: string;
}) {
  const e = mergeEquip(equip);
  const key = [e.base, e.skin, e.hair, e.head, e.eyes, e.outfit, e.held, e.hairTint, e.outfitTint, e.beard, e.beardTint, e.eyeShape, e.brows, e.mouth, e.makeup, e.earrings, e.age, e.body].join('|');
  const src = useMemo(() => {
    const svg = buildAvatarSvg(e, {
      skin: SKINS[e.skin] ?? SKINS.tone2,
      hair: HAIR_COLORS[e.hairTint ?? 'black'] ?? HAIR_COLORS.black,
      beard: HAIR_COLORS[e.beardTint ?? 'black'] ?? HAIR_COLORS.black,
      outfit: OUTFIT_COLORS[e.outfitTint ?? 'slate'] ?? OUTFIT_COLORS.slate,
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <img
      src={src}
      alt={`${BASES.find((b) => b.id === e.base)?.name ?? 'Developer'} character`}
      width={size}
      height={size}
      className={`shrink-0 select-none drop-shadow-[0_4px_4px_rgba(0,0,0,0.3)] ${className ?? ''}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}

export function CharacterChip({ equip, className }: { equip: Equip; className?: string }) {
  return <CharacterAvatar equip={equip} size={20} className={className} />;
}

export function isKnownBase(id: string): boolean {
  return BASE_IDS.has(id);
}
