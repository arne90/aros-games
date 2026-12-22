import type { Phase } from '@/lib/types';

const STEPS = ['Nominate', 'Debate', 'Vote', 'Cards', 'Power'] as const;
type Step = (typeof STEPS)[number];
const PHASE_STEP: Record<Phase, Step | null> = {
  nominate: 'Nominate',
  debate: 'Debate',
  vote: 'Vote',
  vote_reveal: 'Vote',
  legislate_president: 'Cards',
  legislate_chancellor: 'Cards',
  veto_proposed: 'Cards',
  claims: 'Cards',
  exec_investigate: 'Power',
  exec_peek: 'Power',
  exec_pick: 'Power',
  exec_execute: 'Power',
  last_words: 'Power',
  game_over: null,
};

export function RoundTracker({ phase, pace }: { phase: Phase; pace?: 'table' | 'quick' }) {
  const active = PHASE_STEP[phase];
  if (!active) return null;

  const table = (pace ?? (phase === 'debate' ? 'table' : 'quick')) === 'table';
  return (
    <ol aria-label="Round progress" role="list" className={`zd-round-tracker grid min-w-0 gap-1 rounded-lg border border-white/10 bg-slate-950/90 p-1 ${table ? 'grid-cols-5' : 'grid-cols-4'}`}>
      {STEPS.filter((step) => table || step !== 'Debate').map((step) => (
        <li key={step} aria-current={step === active ? 'step' : undefined}
          className={`rounded border px-0.5 py-1 text-center text-xs leading-4 ${step === active
            ? 'border-emerald-400/60 bg-emerald-400/15 font-bold text-emerald-100'
            : 'border-transparent font-medium text-slate-300'}`}>
          {step}
        </li>
      ))}
    </ol>
  );
}
