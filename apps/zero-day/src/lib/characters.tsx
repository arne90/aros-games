import { memo, useEffect, useId, useMemo, useRef } from 'react';
import { buildAvatarSvg, namespaceAvatarIds } from '@/lib/avatarSvg';
import { LAYER_DEFAULTS, normalizeLegacyEquip } from '@catalog';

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
  eyeColor?: string;
  eyeColorLeft?: string;
  eyeColorRight?: string;
  pattern?: string;
  faceMark?: string;
  clothingGraphic?: string;
  // Title is rendered separately from the other portrait flair.
  frame?: string;
  title?: string;
  glow?: string;
  backdrop?: string;
}

export const DEFAULT_EQUIP: Equip = {
  base: 'generic',
  skin: 'tone2',
  hair: LAYER_DEFAULTS.hair,
  head: LAYER_DEFAULTS.head,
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
  eyeColor: 'default',
  eyeColorLeft: 'cyan',
  eyeColorRight: 'amber',
  pattern: 'none',
  faceMark: 'none',
  clothingGraphic: 'skull',
  frame: 'none',
  title: 'none',
  glow: 'none',
  backdrop: 'none',
};

export function mergeEquip(e: Partial<Equip> | null | undefined): Equip {
  return { ...DEFAULT_EQUIP, ...(normalizeLegacyEquip(e) as Partial<Equip>) };
}

export const SKINS: Record<string, string> = {
  tone1: '#f6d7b8',
  tone2: '#eab98d',
  tone3: '#d29b6e',
  tone4: '#a9714b',
  tone5: '#7c4a2d',
  tone6: '#5b3420',
  tone7: '#fbe4d6', // porcelain
  tone8: '#b99a5e', // olive
  tone9: '#3f2417', // ebony
  tone10: '#d98a6c', // ruddy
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
  platinum: '#e5e1d3',
  white: '#f6f6f4',
  neonpink: '#ff3fa4',
  neonblue: '#2dd4ff',
  neongreen: '#39ff6a',
  lavender: '#b7a4e8',
  mint: '#9be3c8',
  peach: '#ffc2a1',
};

export const OUTFIT_COLORS: Record<string, string> = {
  slate: '#3d4856',
  emerald: '#2f6f4f',
  navy: '#2b3a5c',
  maroon: '#7a2f3a',
  teal: '#22606b',
  charcoal: '#23272e',
  sand: '#b09a6a',
  crimson: '#b3202f',
  gold: '#c9971c',
  neonpink: '#ff3fa4',
  neonblue: '#2dd4ff',
  neonlime: '#b5ff2d',
  lavender: '#b7a4e8',
  mint: '#9be3c8',
  peach: '#ffc2a1',
};

export const EYE_COLORS: Record<string, string> = {
  brown: '#6b3f1f',
  blue: '#3b82f6',
  green: '#22a35a',
  hazel: '#a0762b',
  gray: '#94a3b8',
  amber: '#f59e0b',
  violet: '#8b5cf6',
  crimson: '#dc2626',
  cyan: '#22d3ee',
  cyberRed: '#ff3859',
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
    { id: 'winkWacky', name: 'Wacky' }, { id: 'cry', name: 'Teary' }, { id: 'xDizzy', name: 'Dizzy' },
  ],
  brows: [
    { id: 'defaultNatural', name: 'Natural' }, { id: 'raisedExcitedNatural', name: 'Raised' }, { id: 'flatNatural', name: 'Flat' },
    { id: 'upDownNatural', name: 'Skeptical' }, { id: 'sadConcernedNatural', name: 'Worried' }, { id: 'frownNatural', name: 'Frown' },
    { id: 'angryNatural', name: 'Angry' }, { id: 'unibrowNatural', name: 'Unibrow' },
  ],
  mouth: [
    { id: 'smile', name: 'Grin' }, { id: 'default', name: 'Calm' }, { id: 'twinkle', name: 'Smirk' },
    { id: 'serious', name: 'Serious' }, { id: 'tongue', name: 'Tongue' }, { id: 'grimace', name: 'Grimace' },
    { id: 'concerned', name: 'Uh-oh' }, { id: 'disbelief', name: 'Disbelief' }, { id: 'eating', name: 'Snacking' },
    { id: 'sad', name: 'Sad' }, { id: 'screamOpen', name: 'Scream' },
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

const EXPRESSIONS = {
  concerned: { brows: 'sadConcernedNatural', eyeShape: 'side', mouth: 'concerned' },
  happy: { eyeShape: 'happy', mouth: 'smile' },
  alarmed: { eyeShape: 'surprised', mouth: 'screamOpen' },
  eyeRoll: { eyeShape: 'eyeRoll' },
  surprised: { eyeShape: 'surprised' },
  smile: { mouth: 'smile' },
  disbelief: { eyeShape: 'surprised', mouth: 'disbelief' },
  revoked: { eyeShape: 'xDizzy' },
  investigated: { eyeShape: 'side', mouth: 'grimace' },
  sad: { eyeShape: 'cry', mouth: 'sad' },
  focused: {},
} satisfies Record<string, Partial<Equip>>;

export type CharacterMood = keyof typeof EXPRESSIONS;

function LivePortrait({ svg, label, size, className, live, mood, quiet }: {
  svg: string;
  label: string;
  size: number;
  className: string;
  live: boolean;
  mood?: CharacterMood;
  quiet: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const markup = useMemo(() => ({
    __html: namespaceAvatarIds(svg, `zd-avatar-${id.replace(/:/g, '')}`),
  }), [id, svg]);
  // Focused portraits keep a static gaze instead of glancing.
  const glances = mood !== 'focused';

  // Occasional blink/glance by toggling attributes only (no React renders).
  useEffect(() => {
    const el = ref.current;
    if (!el || !live || quiet) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number | undefined;
    let restore: number | undefined;
    const clear = () => {
      window.clearTimeout(timer);
      window.clearTimeout(restore);
      timer = restore = undefined;
      delete el.dataset.blink;
      delete el.dataset.glance;
    };
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (document.hidden || motion.matches) return schedule();
        const glance = glances && Math.random() < 0.3;
        if (glance) el.dataset.glance = Math.random() < 0.5 ? 'l' : 'r';
        else el.dataset.blink = '';
        restore = window.setTimeout(() => {
          delete el.dataset.blink;
          delete el.dataset.glance;
        }, glance ? 900 + Math.random() * 600 : 130);
        schedule();
      }, 2500 + Math.random() * 5500);
    };
    const onChange = () => { clear(); if (!document.hidden && !motion.matches) schedule(); };
    document.addEventListener('visibilitychange', onChange);
    motion.addEventListener('change', onChange);
    onChange();
    return () => {
      clear();
      document.removeEventListener('visibilitychange', onChange);
      motion.removeEventListener('change', onChange);
    };
  }, [live, quiet, glances]);

  return (
    <span
      ref={ref}
      role="img"
      aria-label={label}
      className={`zd-live-portrait block ${className}`}
      data-live={live || undefined}
      data-quiet={quiet || undefined}
      data-mood={mood}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={markup}
    />
  );
}

function CharacterAvatarImpl({ equip, size = 64, className, live = false, animate = false, mood, quiet = false }: {
  equip: Partial<Equip> | null | undefined;
  size?: number;
  className?: string;
  live?: boolean;
  animate?: boolean;
  mood?: CharacterMood;
  /** Seat author sets this for non-active/dead seats: no idle, blink or glance. */
  quiet?: boolean;
}) {
  const e = { ...mergeEquip(equip), ...(live && mood ? EXPRESSIONS[mood] : undefined) };
  const key = JSON.stringify([e.base, e.skin, e.hair, e.head, e.eyes, e.outfit, e.held, e.hairTint, e.outfitTint, e.beard, e.beardTint, e.eyeShape, e.brows, e.mouth, e.makeup, e.earrings, e.age, e.body, e.eyeColor, e.eyeColorLeft, e.eyeColorRight, e.pattern, e.faceMark, e.clothingGraphic, e.backdrop, e.glow, e.frame]);
  const svg = useMemo(() => buildAvatarSvg(e, {
    skin: SKINS[e.skin] ?? SKINS.tone2,
    hair: HAIR_COLORS[e.hairTint ?? 'black'] ?? HAIR_COLORS.black,
    beard: HAIR_COLORS[e.beardTint ?? 'black'] ?? HAIR_COLORS.black,
    outfit: OUTFIT_COLORS[e.outfitTint ?? 'slate'] ?? OUTFIT_COLORS.slate,
    eye: e.eyeColor === 'heterochromia'
      ? [EYE_COLORS[e.eyeColorLeft ?? ''] ?? EYE_COLORS.cyan, EYE_COLORS[e.eyeColorRight ?? ''] ?? EYE_COLORS.amber]
      : EYE_COLORS[e.eyeColor ?? ''],
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, animate), [key, animate]);
  const inline = live || animate;
  const src = useMemo(() => inline ? undefined : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, [inline, svg]);
  const label = `${BASES.find((b) => b.id === e.base)?.name ?? 'Developer'} character`;
  const portraitClass = `shrink-0 select-none rounded-md shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_1px_3px_rgba(0,0,0,0.35)] sm:rounded-none sm:shadow-none sm:drop-shadow-[0_4px_4px_rgba(0,0,0,0.3)] ${className ?? ''}`;

  if (inline) return <LivePortrait svg={svg} label={label} size={size} className={portraitClass} live={live} mood={mood} quiet={quiet} />;

  return (
    <img
      src={src}
      alt={label}
      width={size}
      height={size}
      className={portraitClass}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}

const sameEquip = (a: Partial<Equip> | null | undefined, b: Partial<Equip> | null | undefined) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a) as (keyof Equip)[];
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
};

export const CharacterAvatar = memo(CharacterAvatarImpl, (p, n) =>
  sameEquip(p.equip, n.equip) && p.size === n.size && p.className === n.className
  && p.live === n.live && p.animate === n.animate && p.mood === n.mood && p.quiet === n.quiet);
