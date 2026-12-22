import { useEffect, useState } from 'react';
import { CircleAlert, Timer, UserRound } from 'lucide-react';
import { CharacterAvatar } from '@/lib/characters';
import { waitingOnYou } from '@/lib/gameCues';
import type { Snapshot } from '@/lib/types';

const primary = 'w-full rounded-xl bg-emerald-300 px-4 py-3 text-base font-black text-slate-950 hover:bg-emerald-200 disabled:opacity-50';

/** Tick only at a visible number change, not the whole game tree or every animation frame. */
function Countdown({ until, offset, ballot = false }: { until: number; offset: number; ballot?: boolean }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: number;
    function update() {
      const current = Date.now();
      setNow(current);
      const left = until - offset - current;
      if (left > 0) timer = window.setTimeout(update, left % 1000 || 1000);
    }
    update();
    const wake = () => { window.clearTimeout(timer); update(); };
    document.addEventListener('visibilitychange', wake);
    return () => { document.removeEventListener('visibilitychange', wake); window.clearTimeout(timer); };
  }, [until, offset]);
  const seconds = Math.max(0, Math.ceil((until - offset - now) / 1000));
  if (!ballot) {
    return <p className="flex items-center gap-2 text-sm font-semibold text-slate-200"><Timer aria-hidden="true" className="h-4 w-4" />
      {seconds ? <>Vote opens in <span className="tabular-nums">{seconds}s</span></> : 'Opening the vote…'}</p>;
  }
  return (
    <div data-ballot-countdown={seconds || 'flip'} className="rounded-xl border border-sky-300/40 bg-sky-950 px-3 py-3 text-center text-sky-50">
      <p className="text-[11px] font-bold uppercase tracking-[.2em] text-sky-200">Vote reveal</p>
      {seconds > 0 ? (
        <p role="timer" className="mt-1 text-5xl font-black tabular-nums" aria-label={`${seconds} seconds to reveal`}>{Math.min(3, seconds)}</p>
      ) : <p role="status" className="mt-1 flex min-h-12 items-center justify-center text-xl font-black">Revealing ballots…</p>}
    </div>
  );
}

export function TableTalkPanel({ snapshot, clockOffset, busy, onMove }: {
  snapshot: Snapshot;
  clockOffset: number;
  busy: boolean;
  onMove: (move: string) => void;
}) {
  const g = snapshot.game!;
  const mayAct = waitingOnYou(snapshot);
  switch (g.phase) {
    case 'debate':
      return <div className="space-y-2">
        {g.phaseEndsAt !== undefined && <Countdown key={g.phaseEndsAt} until={g.phaseEndsAt} offset={clockOffset} />}
        {mayAct && <button type="button" className={primary} onClick={() => onMove('call_vote')} disabled={busy}>Call the vote</button>}
      </div>;
    case 'vote_reveal':
      return g.voteRevealAt === undefined ? null : <Countdown key={g.voteRevealAt} until={g.voteRevealAt} offset={clockOffset} ballot />;
    case 'claims':
      return mayAct ? <button type="button" className={primary} onClick={() => onMove('continue')} disabled={busy}>Continue</button> : null;
    case 'last_words': {
      const target = snapshot.players.find((p) => p.id === g.pendingTargetId);
      const name = target?.name ?? 'The selected player';
      return <div className="space-y-2">
        <div className="flex items-center gap-3 rounded-xl border border-rose-400/40 bg-rose-950/60 p-3 text-rose-100">
          {target ? <CharacterAvatar equip={target.equipped} size={40} quiet /> : <UserRound aria-hidden="true" className="h-8 w-8 shrink-0" />}
          <div className="min-w-0 break-words">
            <p className="text-lg font-black leading-tight">{name} gets last words</p>
            <p className="mt-1 text-xs text-rose-200">Let them speak before the Team Lead decides.</p>
          </div>
        </div>
        {mayAct && <div className="space-y-2">
          <p className="flex items-start gap-1.5 text-sm text-rose-200"><CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> Revoking access cannot be undone.</p>
          <button type="button" onClick={() => onMove('confirm_execute')} disabled={busy} className={`${primary} !bg-rose-800 !text-white hover:!bg-rose-700`}>Revoke {name}</button>
          <button type="button" onClick={() => onMove('cancel_execute')} disabled={busy} className="w-full rounded-xl border border-slate-500 px-4 py-3 text-sm font-bold text-slate-100 hover:bg-white/10 disabled:opacity-50">Pick someone else</button>
        </div>}
      </div>;
    }
    default: return null;
  }
}
