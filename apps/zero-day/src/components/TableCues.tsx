import { CircleCheck, CircleX } from 'lucide-react';
import type { Snapshot } from '@/lib/types';
import { votePassed } from '@/lib/gameCues';
import './tableTalk.css';
import type { VoteReveal } from '@/lib/useTableCues';

export function VoteResult({ snapshot, cue }: { snapshot: Snapshot; cue: VoteReveal | null }) {
  const g = snapshot.game!;
  const ballot = g.lastVotes;
  if (!ballot || g.phase === 'vote' || g.phase === 'vote_reveal' || g.phase === 'debate') return null;
  const passed = votePassed(ballot);
  const showsStandingResult = passed
    ? g.phase === 'legislate_president' || g.winReason === 'root_elected'
    : g.phase === 'nominate';
  if (!cue && !showsStandingResult) return null;
  const yes = cue?.approve ?? Object.values(ballot).filter(Boolean).length;
  const no = Object.keys(ballot).length - yes;
  const architect = cue?.architect ?? snapshot.players.find((p) => p.id === g.chancellorId)?.name;
  const failed = cue?.failedVotes ?? (g.failCount || 3);
  const Icon = passed ? CircleCheck : CircleX;
  return (
    <div key={cue?.id ?? g.voteRevealAt} data-ballot-result data-ballot-flip={cue ? true : undefined} role="status"
      className={`flex items-start gap-2.5 rounded-xl border p-3 text-base font-black leading-snug ${passed
        ? 'border-emerald-300/70 bg-emerald-950 text-emerald-50' : 'border-rose-300/70 bg-rose-950 text-rose-50'}`}>
      <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
      <span>{passed ? 'Team approved' : 'Team blocked'} <span className="whitespace-nowrap tabular-nums">{yes}–{no}</span>
        {passed ? (architect ? ` — ${architect} is Architect` : '') : ` — failed votes ${failed}/3`}
        {!passed && failed === 3 && <span className="mt-0.5 block text-sm font-medium">An emergency card was played.</span>}
      </span>
    </div>
  );
}

export function RevokeStamp({ name, animated }: { name: string; animated: boolean }) {
  return (
    <span className="pointer-events-none absolute z-10 inset-0 grid place-items-center">
      {animated && <span aria-hidden="true" className="zd-revoke-glitch absolute inset-0 rounded-[inherit] animate-zd-revoke-glitch" />}
      <span
        className={`rounded border-2 border-red-400 bg-slate-950/95 px-1.5 py-0.5 font-mono text-[9px] sm:text-[10px] font-black tracking-wider text-red-200 shadow-lg ${animated ? 'animate-zd-revoke-stamp' : '-rotate-6'}`}
        aria-label={`${name}: access revoked`}
      >
        ACCESS REVOKED
      </span>
    </span>
  );
}
