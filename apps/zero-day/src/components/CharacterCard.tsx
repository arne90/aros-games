import { CharacterAvatar, mergeEquip, type CharacterMood } from '@/lib/characters';
import { itemFor } from '@/lib/cosmetics';
import type { Equip } from '@/lib/types';
import '@/cosmetics.css';
import '@/living.css';

export function CharacterCard({ equip, size = 64, animate = false, className, live = false, mood }: {
  equip?: Partial<Equip>;
  size?: number;
  animate?: boolean;
  className?: string;
  live?: boolean;
  mood?: CharacterMood;
}) {
  const look = mergeEquip(equip);

  return (
    <span
      className={`zd-cosmetic-card relative isolate block shrink-0 ${animate && !live ? 'zd-avatar-bob' : ''} ${className ?? ''}`}
      style={{ width: size, height: size }}
    >
      <CharacterAvatar equip={look} size={size} live={live} animate={animate} mood={mood} className="block !w-full !h-full" />
    </span>
  );
}

/** Separate from the portrait so compact layouts can put it underneath the handle. */
export function CharacterTitle({ title, animate = false }: { title?: string; animate?: boolean }) {
  const item = itemFor('title', title);
  if (!item || item.id === 'none') return null;

  return (
    <span
      className={`zd-cosmetic-title block max-w-full truncate text-[10px] font-mono leading-tight ${animate && item.animated ? 'zd-cosmetic-holo' : ''}`}
      data-rarity={item.rarity}
      title={item.name}
    >
      {item.name}
    </span>
  );
}
