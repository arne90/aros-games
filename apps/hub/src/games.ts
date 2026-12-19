export type Game = {
  id: string;
  title: string;
  tagline: string;
  accent: string;
} & (
  | { status: 'live'; players: string; href: string; hasScores?: true }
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
    id: 'firewall',
    title: 'Firewall',
    tagline: 'Block malicious packets, let the clean ones through. How long can you hold the line?',
    players: '1 player · 1–4 minutes',
    href: '/firewall/',
    status: 'live',
    accent: '#ff8cb4',
    hasScores: true,
  },
  {
    id: 'insert-coin',
    title: 'Insert Coin',
    tagline: 'More games soon',
    players: null,
    href: null,
    status: 'soon',
    accent: '#c4afe6',
  },
];
