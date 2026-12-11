import {
  Terminal, Ghost, Bot, VenetianMask, Swords, Glasses, Skull, Sparkles,
} from 'lucide-react';
import type { ComponentType } from 'react';

export const AVATARS: { id: string; name: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'terminal', name: 'Operator', icon: Terminal },
  { id: 'ghost', name: 'Ghost', icon: Ghost },
  { id: 'robot', name: 'Bot', icon: Bot },
  { id: 'spy', name: 'Spy', icon: VenetianMask },
  { id: 'ninja', name: 'Ninja', icon: Swords },
  { id: 'wig', name: 'Chameleon', icon: Glasses },
  { id: 'skull', name: 'Reaper', icon: Skull },
  { id: 'alien', name: 'Alien', icon: Sparkles },
];

export function avatarIcon(id: string): ComponentType<{ className?: string }> {
  return AVATARS.find((a) => a.id === id)?.icon ?? Terminal;
}

export const COLORS: Record<string, { label: string; chip: string; ring: string }> = {
  emerald: { label: 'Emerald', chip: 'bg-emerald-500', ring: 'ring-emerald-400' },
  cyan: { label: 'Cyan', chip: 'bg-cyan-400', ring: 'ring-cyan-300' },
  amber: { label: 'Amber', chip: 'bg-amber-400', ring: 'ring-amber-300' },
  rose: { label: 'Rose', chip: 'bg-rose-500', ring: 'ring-rose-400' },
  violet: { label: 'Violet', chip: 'bg-violet-400', ring: 'ring-violet-300' },
  lime: { label: 'Lime', chip: 'bg-lime-400', ring: 'ring-lime-300' },
  sky: { label: 'Sky', chip: 'bg-sky-400', ring: 'ring-sky-300' },
  orange: { label: 'Orange', chip: 'bg-orange-400', ring: 'ring-orange-300' },
};

export function colorChip(id: string): string {
  return (COLORS[id] ?? COLORS.emerald).chip;
}

export function colorRing(id: string): string {
  return (COLORS[id] ?? COLORS.emerald).ring;
}
