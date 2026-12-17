import type { CSSProperties } from 'react';
import { VOTE_STEP_MS, VOTE_TAG_MS } from '@/lib/gameCues';
import type { VoteReveal } from '@/lib/useTableCues';

export function VoteBanner({ vote }: { vote: VoteReveal }) {
  return (
    <div
      role="status"
      key={vote.id}
      className={`pointer-events-none absolute z-10 inset-x-3 top-1/2 -translate-y-1/2 flex justify-center`}
    >
      <div
        className={`rounded-lg border px-5 py-2 shadow-lg font-mono font-black tracking-[0.32em] text-lg sm:text-2xl animate-zd-vote-banner ${
          vote.passed ? 'bg-emerald-950 border-emerald-400 text-emerald-200' : 'bg-red-950 border-red-400 text-red-200'
        }`}
        style={{ '--zd-vote-delay': `${Math.max(0, vote.voters.length - 1) * VOTE_STEP_MS + VOTE_TAG_MS}ms` } as CSSProperties}
      >
        {vote.passed ? 'PASSED' : 'BLOCKED'}
      </div>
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
