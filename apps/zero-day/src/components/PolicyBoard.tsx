import { Snapshot, Side } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { ShieldCheck, Bug, Shield, BugOff, Search, Eye, UserCheck, Ban, Skull, TriangleAlert, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { votePassed, voteResolved } from '@/lib/gameCues';
import { GLOSSARY, type GlossaryId } from '@/lib/glossary';
import { Term } from './Term';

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

const POWER_UI = {
  investigate: { Icon: Search, id: 'background-check', summary: 'secretly learn a player’s team' },
  peek: { Icon: Eye, id: 'deck-peek', summary: 'secretly look at the next three cards' },
  pick: { Icon: UserCheck, id: 'pick-lead', summary: 'choose who leads next' },
  execute: { Icon: Ban, id: 'revoke', summary: 'lock a player out of the game' },
} satisfies Record<NonNullable<Power>, { Icon: typeof Search; id: GlossaryId; summary: string }>;

const EXPLOIT_NUMBERS = [1, 2, 3, 4, 5, TOTAL_EXPLOIT];

export function PowerSchedule({ players }: { players: number }) {
  return (
    <dl className="space-y-1.5 text-xs sm:text-sm">
      {EXPLOIT_NUMBERS.map((number) => {
        const power = powerFor(number, players);
        const entry = power && POWER_UI[power];
        return (
          <div key={number} className="flex items-baseline gap-2 border-t border-white/10 pt-1.5">
            <dt className="shrink-0 font-mono text-rose-300" aria-label={`${number} Exploits`}>{number}</dt>
            <dd className="min-w-0 flex-1">
              {number === TOTAL_EXPLOIT ? <><Term id="black-hat">Black Hats</Term> win</> : entry
                ? <><Term id={entry.id}>{GLOSSARY[entry.id].term}</Term> — {entry.summary}</>
                : <span className="text-slate-400">No power</span>}
              {number === 5 && <> · <Term id="veto">Veto</Term> unlocked</>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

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
  const nextUnlock = EXPLOIT_NUMBERS.find((number) => number > g.exploitCount && powerFor(number, n));
  const nextPower = nextUnlock && powerFor(nextUnlock, n);
  const next = nextPower && POWER_UI[nextPower];
  const exploitSlots = EXPLOIT_NUMBERS.map((number) => {
    if (number === TOTAL_EXPLOIT) return <Skull className="size-4" />;
    const power = powerFor(number, n);
    if (!power) return null;
    const { Icon } = POWER_UI[power];
    return <Icon className="size-4" />;
  });
  return (
    <div className={`${t.panel} border rounded-xl p-2 sm:p-2.5`}>
      <Track
        label="Security Patches"
        term="patch"
        count={g.patchCount}
        stampFrom={stamp.patch}
        flash="bg-emerald-200"
        total={TOTAL_PATCH}
        color={t.patchColor}
        iconColor={t.patchIcon}
        textColor={t.patchText}
        icon={<ShieldCheck className="w-4 h-4" />}
        slots={Array.from({ length: TOTAL_PATCH }, (_, i) => i === TOTAL_PATCH - 1 ? <ShieldCheck className="size-4" /> : null)}
      />
      <div className="h-1.5" />
      <Track
        label="Zero-Day Exploits"
        term="exploit"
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
      <div className={`mt-2 space-y-1 px-0.5 text-xs leading-snug sm:text-sm ${t.text}`}>
        {next && (
          <p>
            <strong>{nextUnlock === g.exploitCount + 1 ? 'Next Exploit unlocks' : `At ${nextUnlock} Exploits`}:</strong>{' '}
            <Term id={next.id}>{GLOSSARY[next.id].term}</Term> — {next.summary}
          </p>
        )}
        <p className="flex items-center gap-1.5 text-rose-200">
          <Skull className="size-3.5 shrink-0" aria-hidden="true" />
          <span><strong>6 Exploits:</strong> <Term id="black-hat">Black Hats</Term> win</span>
        </p>
        <details>
          <summary className="group flex w-fit cursor-pointer list-none items-center gap-1 py-1 font-semibold text-slate-300 hover:text-white [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" /> Power legend · {n} players
          </summary>
          <div className="pb-1 pt-1"><PowerSchedule players={n} /></div>
        </details>
      </div>
      {g.exploitCount >= 3 && g.phase !== 'game_over' && (
        <p className={`my-2 flex items-start gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/10 px-2 py-1.5 text-xs font-semibold leading-snug text-rose-200 ${danger ? 'animate-zd-danger' : ''}`}>
          <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
          <span>3+ Exploits: electing the <Term id="root">Root</Term> as <Term id="architect">Architect</Term> wins for Black Hats</span>
        </p>
      )}
      <div className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-black/25 px-2 py-1.5 text-xs ${t.textDim}`}>
        <VoteTracker fails={g.failCount} pulse={failedPulse} dim={t.text} accentBg={t.accentBg} />
        {g.vetoUnlocked && <span className={t.accent}><Term id="veto">Veto</Term> unlocked</span>}
      </div>
    </div>
  );
}

function Track({ label, term, count, stampFrom, flash, total, color, iconColor, textColor, icon, slots, marker }: {
  label: string; term: 'patch' | 'exploit'; count: number; stampFrom: number; flash: string; total: number; color: string; iconColor: string; textColor: string; icon: ReactNode;
  slots: ReactNode[]; marker?: number;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold mb-1">
        <span aria-hidden="true" className={iconColor}>{icon}</span>
        <span className={textColor}><Term id={term}>{label}</Term> — {count}/{total}</span>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }).map((_, i) => {
          const filled = i < count;
          const slot = slots[i];
          return (
            <div
              key={i}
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
              ) : slot ? <span className="text-white/60">{slot}</span> : null}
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
      <strong className="text-white"><Term id="failed-votes">Failed votes</Term> <span className="font-mono">{fails}/3</span></strong>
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
      <span className={`basis-full ${dim}`}>3 failed votes: top card is enacted automatically</span>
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
