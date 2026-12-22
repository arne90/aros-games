import { Eye, ShieldCheck, Bug, VenetianMask } from 'lucide-react';
import type { ReactNode } from 'react';
import type { GameView } from '@/lib/types';
import { Term } from './Term';

export function QuietTable({ game, onMyRole, onShowTable, children }: {
  game: GameView;
  onMyRole?: () => void;
  onShowTable: () => void;
  children: ReactNode;
}) {
  return (
    <main data-table-quiet className="mx-auto grid min-h-[calc(100dvh-5rem)] w-full max-w-xl content-center gap-5 px-2 py-6 sm:gap-6">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-[.22em] text-emerald-300">Table talk</p>
        <h1 className="text-3xl font-black leading-tight text-white sm:text-4xl">Eyes up — talk it out</h1>
        <p className="mt-2 text-sm text-slate-300">Look at the table. Your phone will tell you when it’s your move.</p>
      </div>
      <div className="space-y-2">{children}</div>
      <dl className="grid grid-cols-2 gap-3 text-slate-100" aria-label="Policies on the board">
        <div className="rounded-2xl border border-white/15 bg-slate-900 p-3 sm:p-4">
          <dt className="flex items-center gap-2 text-sm font-bold"><ShieldCheck aria-hidden="true" className="h-5 w-5 text-emerald-300" /><Term id="patch">Patches</Term></dt>
          <dd className="mt-1 text-4xl font-black tabular-nums">{game.patchCount}<span className="text-base font-medium text-slate-300"> / 5</span></dd>
        </div>
        <div className="rounded-2xl border border-white/15 bg-slate-900 p-3 sm:p-4">
          <dt className="flex items-center gap-2 text-sm font-bold"><Bug aria-hidden="true" className="h-5 w-5 text-rose-300" /><Term id="exploit">Exploits</Term></dt>
          <dd className="mt-1 text-4xl font-black tabular-nums">{game.exploitCount}<span className="text-base font-medium text-slate-300"> / 6</span></dd>
        </div>
      </dl>
      <div className="flex gap-2">
        {onMyRole && <button type="button" className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-600 px-2 py-3 text-sm font-bold text-slate-100 hover:bg-slate-800" onClick={onMyRole}>
          <VenetianMask aria-hidden="true" className="h-5 w-5" /> My role
        </button>}
        <button type="button" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-300 px-2 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-200" onClick={onShowTable}>
          <Eye aria-hidden="true" className="h-5 w-5" /> Show table
        </button>
      </div>
    </main>
  );
}
