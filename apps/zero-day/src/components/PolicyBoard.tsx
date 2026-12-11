import { Snapshot, Side } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { ShieldCheck, Bug, Shield, BugOff, Search, Eye, UserCheck, Ban, Skull } from 'lucide-react';
import type { ReactNode } from 'react';

const TOTAL_PATCH = 5;
const TOTAL_EXPLOIT = 6;

type Power = 'investigate' | 'peek' | 'pick' | 'execute' | null;

// Client copy of the server's power table; it only labels the board.
function powerFor(slot: number, n: number): Power {
  if (slot === 4 || slot === 5) return 'execute';
  if (n <= 6) return slot === 3 ? 'peek' : null;
  if (n <= 8) return slot === 2 ? 'investigate' : slot === 3 ? 'pick' : null;
  return slot <= 2 ? 'investigate' : slot === 3 ? 'pick' : null;
}

const POWER_UI: Record<Exclude<Power, null>, { icon: ReactNode; label: string }> = {
  investigate: { icon: <Search className="w-3.5 h-3.5" />, label: 'Check' },
  peek: { icon: <Eye className="w-3.5 h-3.5" />, label: 'Peek' },
  pick: { icon: <UserCheck className="w-3.5 h-3.5" />, label: 'Pick Lead' },
  execute: { icon: <Ban className="w-3.5 h-3.5" />, label: 'Revoke' },
};

export function PolicyBoard({ snapshot }: { snapshot: Snapshot }) {
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  const n = snapshot.players.length;
  const exploitSlots = Array.from({ length: TOTAL_EXPLOIT }, (_, i) => {
    if (i === TOTAL_EXPLOIT - 1) return { icon: <Skull className="w-3.5 h-3.5" />, label: 'Breach' };
    const p = powerFor(i + 1, n);
    return p ? POWER_UI[p] : null;
  });
  return (
    <div className={`${t.panel} border rounded-2xl p-4 sm:p-5`}>
      <Track
        label={`Security Patches — ${g.patchCount}/${TOTAL_PATCH}`}
        count={g.patchCount}
        total={TOTAL_PATCH}
        color={t.patchColor}
        textColor={t.patchText}
        icon={<ShieldCheck className="w-4 h-4" />}
        slots={Array.from({ length: TOTAL_PATCH }, (_, i) => i === TOTAL_PATCH - 1 ? { icon: <ShieldCheck className="w-3.5 h-3.5" />, label: 'Secured' } : null)}
      />
      <div className="h-3" />
      <Track
        label={`Zero-Day Exploits — ${g.exploitCount}/${TOTAL_EXPLOIT}`}
        count={g.exploitCount}
        total={TOTAL_EXPLOIT}
        color={t.exploitColor}
        textColor={t.exploitText}
        icon={<Bug className="w-4 h-4" />}
        slots={exploitSlots}
        marker={3}
      />
      <div className={`mt-3 flex items-center gap-1.5 text-xs ${t.textDim}`}>
        <VoteTracker fails={g.failCount} dim={t.textDim} accent={t.accent} />
      </div>
      {g.exploitCount >= 3 && (
        <div className="mt-2 text-xs text-red-300">Danger zone: if the Root is elected Architect now, the Black Hats win.</div>
      )}
      {g.vetoUnlocked && (
        <div className={`mt-2 text-xs ${t.accent}`}>Veto power is unlocked — Architects can scrap a hand.</div>
      )}
    </div>
  );
}

function Track({ label, count, total, color, textColor, icon, slots, marker }: {
  label: string; count: number; total: number; color: string; textColor: string; icon: ReactNode;
  slots: ({ icon: ReactNode; label: string } | null)[]; marker?: number;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-sm font-semibold mb-1.5">
        <span className={color.replace('bg-', 'text-')}>{icon}</span>
        <span className={textColor}>{label}</span>
      </div>
      <div className="flex gap-1.5">
        {Array.from({ length: total }).map((_, i) => {
          const filled = i < count;
          const slot = slots[i];
          return (
            <div
              key={i}
              title={slot?.label}
              className={`relative h-10 sm:h-12 lg:h-16 flex-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-all duration-500 ${
                filled ? `${color} border-transparent shadow-lg animate-[slotIn_500ms_ease-out]` : 'border-white/10 bg-black/30'
              } ${marker !== undefined && i === marker ? 'ml-1' : ''}`}
            >
              {filled ? (
                <span className="text-white/90">{icon}</span>
              ) : slot ? (
                <>
                  <span className="text-white/40">{slot.icon}</span>
                  <span className="hidden sm:block text-[9px] lg:text-[10px] uppercase tracking-wide text-white/40 font-semibold">{slot.label}</span>
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VoteTracker({ fails, dim, accent }: { fails: number; dim: string; accent: string }) {
  return (
    <>
      <span className={dim}>Failed votes:</span>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`inline-block w-3 h-3 rounded-full border ${i < fails ? `${accent.replace('text-', 'bg-')} border-transparent` : 'border-white/20'}`}
        />
      ))}
      <span className={dim}>— 3 enacts the top card.</span>
    </>
  );
}

export function PolicyCard({ side, faceDown, onClick, selected, size = 'md' }: {
  side: Side;
  faceDown?: boolean;
  onClick?: () => void;
  selected?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims = size === 'lg' ? 'w-24 h-36' : size === 'sm' ? 'w-14 h-20' : 'w-[72px] h-28';
  const isWhite = side === 'white';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`${dims} rounded-lg border-2 flex flex-col items-center justify-center gap-1 transition-all duration-200 shrink-0 ${
        faceDown
          ? 'bg-slate-800 border-slate-600'
          : isWhite
            ? 'bg-emerald-600 border-emerald-300'
            : 'bg-red-700 border-red-300'
      } ${selected ? 'ring-4 ring-white/70 -translate-y-2' : ''} ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl' : 'cursor-default'}`}
    >
      {faceDown ? (
        <Shield className="w-6 h-6 text-slate-500" />
      ) : isWhite ? (
        <>
          <ShieldCheck className="w-7 h-7 text-white" />
          <span className="text-[10px] font-bold text-white uppercase tracking-wide">Patch</span>
        </>
      ) : (
        <>
          <BugOff className="w-7 h-7 text-white" />
          <span className="text-[10px] font-bold text-white uppercase tracking-wide">Exploit</span>
        </>
      )}
    </button>
  );
}
