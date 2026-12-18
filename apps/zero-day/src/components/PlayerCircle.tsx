import { Snapshot, GameView } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { useState } from 'react';
import { Crown, Hammer, Skull, EyeOff, Bot, BellRing } from 'lucide-react';
import { CharacterCard, CharacterTitle } from '@/components/CharacterCard';
import { motion, useReducedMotion } from 'motion/react';
import { VOTE_STEP_MS } from '@/lib/gameCues';
import type { VoteReveal } from '@/lib/useTableCues';
import { useCharacterMoods } from '@/lib/useCharacterMoods';
import { RevokeStamp } from './TableCues';

interface Props {
  voteReveal: VoteReveal | null;
  revoked: string[];
  snapshot: Snapshot;
  onNominate: (playerId: string) => void;
  onPick: (playerId: string) => void;
  onInvestigate: (playerId: string) => void;
  onExecute: (playerId: string) => void;
  onMarkAfk: (playerId: string) => void;
  onNudge?: (playerId: string) => Promise<boolean>;
  nudgeDisabled?: boolean;
  busy: boolean;
  pending: string | null;
}

export function PlayerCircle({ snapshot, voteReveal, revoked, onNominate, onPick, onInvestigate, onExecute, onMarkAfk, onNudge, nudgeDisabled = false, busy, pending }: Props) {
  const [nudged, setNudged] = useState<string[]>([]);
  const [sendingNudge, setSendingNudge] = useState<string[]>([]);
  const reduced = useReducedMotion();
  const t = themeOrDefault(snapshot.theme);
  const g: GameView = snapshot.game!;
  const moods = useCharacterMoods(snapshot);
  const isLead = g.presidentId === snapshot.you.id;
  const seatTarget = isLead && (g.phase === 'nominate' || g.phase === 'exec_pick' || g.phase === 'exec_investigate' || g.phase === 'exec_execute');

  const actionable = (playerId: string): null | 'nominate' | 'pick' | 'investigate' | 'execute' => {
    if (!isLead || !g.aliveIds.includes(snapshot.you.id)) return null;
    if (playerId === snapshot.you.id) return null;
    if (!g.aliveIds.includes(playerId)) return null;
    switch (g.phase) {
      case 'nominate':
        return g.termLimited.includes(playerId) ? null : 'nominate';
      case 'exec_pick':
        return 'pick';
      case 'exec_investigate':
        return g.investigatedIds?.includes(playerId) ? null : 'investigate';
      case 'exec_execute':
        return 'execute';
      default:
        return null;
    }
  };

  return (
    <div
      data-gaze={seatTarget ? 'seats' : g.phase === 'exec_peek' ? 'peek' : undefined}
      className="zd-seat-grid -m-1 p-1 overflow-hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2 lg:gap-3"
    >
      {snapshot.players.map((p) => {
        const isDead = !g.aliveIds.includes(p.id);
        const mood = moods[p.id];
        const isWaitingOn = !isDead && (
          g.waitingIds ? g.waitingIds.includes(p.id) : g.phase === 'vote'
            ? (g.votedIds ? !g.votedIds.includes(p.id) : p.id === snapshot.you.id && !snapshot.you.hasVoted)
            : g.phase === 'legislate_chancellor'
              ? g.chancellorId === p.id
              : (g.phase === 'nominate' || g.phase === 'legislate_president' || g.phase === 'veto_proposed' || g.phase.startsWith('exec_')) && g.presidentId === p.id
        );
        const action = actionable(p.id);
        return (
          <div key={p.id} className="flex min-w-0 flex-col gap-1">
          <button
            onClick={() => {
              if (!action || pending) return;
              if (action === 'nominate') onNominate(p.id);
              if (action === 'pick') onPick(p.id);
              if (action === 'investigate') onInvestigate(p.id);
              if (action === 'execute') onExecute(p.id);
            }}
            disabled={!action || !!pending}
            className={`relative flex flex-1 items-center gap-2.5 p-2 lg:p-2.5 rounded-2xl border text-left transition-transform ${t.panelBorder} ${
              isDead ? 'bg-black/40' : ''
            } ${
              action
                ? 'hover:ring-2 hover:ring-white/50 motion-safe:hover:-translate-y-0.5 cursor-pointer bg-black/40'
                : 'bg-black/20 cursor-default'
            } ${pending === p.id ? 'motion-safe:animate-pulse ring-2 ring-white/50' : ''} ${
              isWaitingOn ? 'ring-2 ring-amber-400/60' : p.id === snapshot.you.id ? 'ring-1 ring-emerald-400/40' : ''
            }`}
          >
            {isWaitingOn && <span aria-hidden="true" className="zd-waiting-pulse pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-amber-300/70" />}
            <span className={`shrink-0 ${isDead && mood !== 'revoked' ? 'grayscale opacity-40 zd-portrait-inactive' : ''}`}>
              <CharacterCard equip={p.equipped} size={64} live mood={mood} className="!w-11 !h-11 sm:!w-12 sm:!h-12 lg:!w-16 lg:!h-16" />
            </span>
            <div className={`min-w-0 flex-1 ${isDead ? 'opacity-50 grayscale' : ''}`}>
              <div className={`text-sm lg:text-base font-semibold truncate flex items-center gap-1.5 ${t.text}`}>
                <span className="truncate">{p.name}</span>
                {p.isBot && <Bot className="w-3.5 h-3.5 shrink-0 text-sky-300/80" aria-label="bot" />}
              </div>
              <CharacterTitle title={p.equipped?.title} />
              <div className="flex items-center gap-1.5 flex-wrap">
                {p.afk && g.phase !== 'game_over' && <span className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 text-[10px] font-bold text-amber-200">
                  <Bot className="h-3 w-3" aria-hidden="true" /> AFK
                </span>}
                {g.presidentId === p.id && (
                  <motion.span layoutId={reduced ? undefined : 'zd-lead'} transition={{ layout: { duration: 0.3 } }} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                    <Crown className="w-3 h-3" /> Lead
                  </motion.span>
                )}
                {g.chancellorId === p.id && (
                  <motion.span layoutId={reduced ? undefined : 'zd-architect'} transition={{ layout: { duration: 0.3 } }} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-sky-300">
                    <Hammer className="w-3 h-3" /> Architect
                  </motion.span>
                )}
                {isDead && (
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-400">
                    <EyeOff className="w-3 h-3" /> locked out
                  </span>
                )}
                {g.termLimited.includes(p.id) && g.phase === 'nominate' && (
                  <span className={`text-[10px] ${t.textDim}`}>term-limited</span>
                )}
                {g.investigatedIds?.includes(p.id) && (
                  <span className={`text-[10px] ${t.textDim}`}>checked</span>
                )}
                {g.lastVotes && p.id in g.lastVotes && g.phase !== 'vote' && (
                  <span
                    key={voteReveal?.id ?? 'last-vote'}
                    className={`text-[10px] font-bold uppercase tracking-wide px-1.5 rounded ${voteReveal ? 'animate-zd-vote-tag' : ''} ${g.lastVotes[p.id] ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}
                    style={voteReveal ? { animationDelay: `${Math.max(0, voteReveal.voters.indexOf(p.id)) * VOTE_STEP_MS}ms` } : undefined}
                  >
                    {g.lastVotes[p.id] ? 'Approved' : 'Blocked'}
                  </span>
                )}
              </div>
            </div>
            {isWaitingOn && <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 motion-safe:animate-pulse" aria-label="waiting" />}
            {isDead && <Skull className="w-4 h-4 text-red-400/60" />}
            {isDead && <RevokeStamp name={p.name} animated={revoked.includes(p.id)} />}
          </button>
          {onNudge && !nudgeDisabled && p.id !== snapshot.you.id && g.nudgeTargetIds?.includes(p.id) && !nudged.includes(p.id) && (
            <button type="button"
              disabled={sendingNudge.includes(p.id)}
              onClick={async () => {
                setSendingNudge((ids) => [...ids, p.id]);
                try {
                  if (await onNudge(p.id)) {
                    setNudged((ids) => [...ids, p.id]);
                    window.setTimeout(() => setNudged((ids) => ids.filter((id) => id !== p.id)), 15000);
                  }
                } finally {
                  setSendingNudge((ids) => ids.filter((id) => id !== p.id));
                }
              }}
              aria-label={`Nudge ${p.name}`}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 px-2 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 disabled:opacity-50">
              <BellRing className="h-3 w-3" aria-hidden="true" /> Nudge
            </button>
          )}
          {g.markAfkIds?.includes(p.id) && (
            <button type="button" disabled={busy} onClick={() => onMarkAfk(p.id)}
              aria-label={`Mark ${p.name} AFK`} className="rounded-lg border border-amber-500/40 px-2 py-1 text-xs text-amber-200 hover:bg-amber-500/15 disabled:opacity-50">
              Mark AFK
            </button>
          )}
          </div>
        );
      })}
    </div>
  );
}
