type Game = {
  id: string;
  title: string;
  tagline: string;
  accent: string;
} & (
  | { status: 'live'; players: string; href: string }
  | { status: 'soon'; players: null; href: null }
);

export const games: readonly Game[] = [
  {
    id: 'zero-day',
    title: 'Zero Day',
    tagline: 'Hidden-identity social deduction. Patches, exploits, and betrayal.',
    players: '5–10 players · about 20 minutes',
    href: '/zero-day/',
    status: 'live',
    accent: '#87f5c2',
  },
  {
    id: 'insert-coin',
    title: 'Insert Coin',
    tagline: 'More games soon',
    players: null,
    href: null,
    status: 'soon',
    accent: '#b4a1d6',
  },
];
