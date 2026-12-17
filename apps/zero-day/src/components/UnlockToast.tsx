import { Sparkles } from 'lucide-react';
import { getItem, RARITY_STYLE } from '@/lib/cosmetics';
import type { Equip } from '@/lib/types';
import { CharacterCard } from './CharacterCard';

export function UnlockToast({ itemIds, equip, newCaches = 0, inviteReward = 0, onDecrypt }: {
  itemIds?: string[]; equip?: Partial<Equip>; newCaches?: number; inviteReward?: number; onDecrypt?: () => void;
}) {
  const items = (itemIds ?? []).map((id) => getItem(id)).filter((item) => item !== undefined);
  if (!items.length && !newCaches && !inviteReward) return null;

  return (
    <aside className="mt-5 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-left" aria-label="Game rewards">
      <h3 className="flex items-center gap-1.5 text-sm font-bold text-amber-200">
        <Sparkles className="h-4 w-4" aria-hidden="true" /> {items.length ? 'New unlock!' : 'Game rewards'}
      </h3>
      {items.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.id} className={`flex items-center gap-2 rounded-lg border px-2 py-1 ${RARITY_STYLE[item.rarity].tile}`}>
            <CharacterCard equip={{ ...equip, [item.layer]: item.id }} size={32} />
            <span className={`text-xs font-semibold ${RARITY_STYLE[item.rarity].text}`}>{item.name}</span>
          </li>
        ))}
      </ul>}
      {inviteReward > 0 && <p role="status" className="mt-2 text-sm font-bold text-amber-200">+{inviteReward} BTC invite reward for finishing your first game!</p>}
      {newCaches > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="font-mono text-sm font-bold text-amber-200">+{newCaches} Encrypted {newCaches === 1 ? 'Cache' : 'Caches'}</p>
          {onDecrypt && <button onClick={onDecrypt} className="rounded-lg bg-amber-300 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200">Decrypt now</button>}
        </div>
      )}
    </aside>
  );
}
