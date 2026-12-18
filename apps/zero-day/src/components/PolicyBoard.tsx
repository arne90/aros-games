import { Snapshot, Side } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { ShieldCheck, Bug, Shield, BugOff, Search, Eye, UserCheck, Ban, Skull } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { votePassed, voteResolved } from '@/lib/gameCues';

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
  const previous = useRef(g);
  const [stamp, setStamp] = useState({ patch: g.patchCount, exploit: g.exploitCount });
  const [failedPulse, setFailedPulse] = useState<{ from: number; to: number; serial: number } | null>(null);
  const [danger, setDanger] = useState(false);

  useEffect(() => {
    const before = previous.current;
    previous.current = g;
    if (g.patchCount !== before.patchCount || g.exploitCount !== before.exploitCount) {
      setStamp({ patch: before.patchCount, exploit: before.exploitCount });
    }
    if (g.failCount > before.failCount || (g.failCount === 0 && before.failCount === 2
      && g.lastVotes && !votePassed(g.lastVotes) && voteResolved(before, g))) {
      setFailedPulse((pulse) => ({ from: before.failCount, to: g.failCount || 3, serial: (pulse?.serial ?? 0) + 1 }));
    } else if (g.failCount !== before.failCount && failedPulse) {
      setFailedPulse(null);
    }
    if (before.exploitCount < 3 && g.exploitCount >= 3) setDanger(true);
  }, [g, failedPulse]);
  const exploitSlots = Array.from({ length: TOTAL_EXPLOIT }, (_, i) => {
    if (i === TOTAL_EXPLOIT - 1) return { icon: <Skull className="w-3.5 h-3.5" />, label: 'Breach' };
    const p = powerFor(i + 1, n);
    return p ? POWER_UI[p] : null;
  });
  return (
    <div className={`${t.panel} border rounded-xl p-2 sm:p-2.5`}>
      <Track
        label={`Security Patches — ${g.patchCount}/${TOTAL_PATCH}`}
        count={g.patchCount}
        stampFrom={stamp.patch}
        flash="bg-emerald-200"
        total={TOTAL_PATCH}
        color={t.patchColor}
        iconColor={t.patchIcon}
        textColor={t.patchText}
        icon={<ShieldCheck className="w-4 h-4" />}
        slots={Array.from({ length: TOTAL_PATCH }, (_, i) => i === TOTAL_PATCH - 1 ? { icon: <ShieldCheck className="w-3.5 h-3.5" />, label: 'Secured' } : null)}
      />
      <div className="h-1.5" />
      <Track
        label={`Zero-Day Exploits — ${g.exploitCount}/${TOTAL_EXPLOIT}`}
        count={g.exploitCount}
        stampFrom={stamp.exploit}
        flash="bg-red-200"
        total={TOTAL_EXPLOIT}
        color={t.exploitColor}
        iconColor={t.exploitIcon}
        textColor={t.exploitText}
        icon={<Bug className="w-4 h-4" />}
        slots={exploitSlots}
        marker={3}
      />
      <div className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-black/25 px-2 py-1 text-xs ${t.textDim}`}>
        <VoteTracker fails={g.failCount} pulse={failedPulse} dim={t.textDim} accentBg={t.accentBg} />
        {g.exploitCount >= 3 && (
          <span className={`text-red-300 ${danger ? 'animate-zd-danger' : ''}`} title="If the Root is elected Architect now, the Black Hats win.">Root election wins for Black Hats</span>
        )}
        {g.vetoUnlocked && <span className={t.accent} title="Architects can scrap a hand.">Veto unlocked</span>}
      </div>
    </div>
  );
}

function Track({ label, count, stampFrom, flash, total, color, iconColor, textColor, icon, slots, marker }: {
  label: string; count: number; stampFrom: number; flash: string; total: number; color: string; iconColor: string; textColor: string; icon: ReactNode;
  slots: ({ icon: ReactNode; label: string } | null)[]; marker?: number;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold mb-1">
        <span className={iconColor}>{icon}</span>
        <span className={textColor}>{label}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: total }).map((_, i) => {
          const filled = i < count;
          const slot = slots[i];
          return (
            <div
              key={i}
              title={slot?.label}
              data-policy-slot={filled ? undefined : marker === undefined ? 'white' : 'black'}
              className={`relative h-9 flex-1 min-w-0 rounded-md border flex flex-col items-center justify-center ${
                filled ? `${color} border-transparent shadow-lg ${i >= stampFrom ? 'animate-zd-stamp' : ''}` : 'border-white/10 bg-black/30'
              } ${marker !== undefined && i === marker ? 'ml-1' : ''}`}
            >
              {filled ? (
                <>
                  {i >= stampFrom && <span aria-hidden="true" className={`pointer-events-none absolute inset-0 rounded-[inherit] animate-zd-flash ${flash}`} />}
                  <span className={`${textColor} opacity-90`}>{icon}</span>
                </>
              ) : slot ? (
                <>
                  <span className="text-white/40">{slot.icon}</span>
                  <span className="max-w-full truncate px-0.5 text-[9px] leading-none uppercase tracking-tight text-white/55 font-semibold">{slot.label}</span>
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VoteTracker({ fails, pulse, dim, accentBg }: {
  fails: number; pulse: { from: number; to: number; serial: number } | null; dim: string; accentBg: string;
}) {
  return (
    <>
      <strong className="text-white">Failed votes <span className="font-mono">{fails}/3</span></strong>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`relative inline-block w-3 h-3 shrink-0 rounded-full border ${i < fails ? `${accentBg} border-transparent` : 'border-white/20'}`}
        >
          {pulse && i >= pulse.from && i < pulse.to && (
            <span key={pulse.serial} aria-hidden="true" className={`absolute inset-0 rounded-full ${accentBg} animate-zd-fail-pulse`} />
          )}
        </span>
      ))}
      <span title="At three failed votes, enact the top card of the deck." className={dim}>At 3: Chaos</span>
    </>
  );
}

export function PolicyCard({ side, faceDown, onClick, selected, size = 'md' }: {
  side: Side;
  faceDown?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  selected?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims = size === 'lg' ? 'w-[clamp(3.5rem,20vw,5rem)] h-[104px] sm:h-28' : size === 'sm' ? 'w-14 h-20' : 'w-[72px] h-28';
  const isWhite = side === 'white';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`${dims} rounded-lg border-2 flex flex-col items-center justify-center gap-1 transition-transform duration-200 shrink-0 ${
        faceDown
          ? 'bg-slate-800 border-slate-600'
          : isWhite
            ? 'bg-emerald-600 border-emerald-300'
            : 'bg-red-700 border-red-300'
      } ${selected ? 'ring-4 ring-white/70 motion-safe:-translate-y-2' : ''} ${onClick ? 'cursor-pointer motion-safe:hover:-translate-y-1 hover:shadow-xl' : 'cursor-default'}`}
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
