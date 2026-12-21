import type { Snapshot, PublicPlayer } from '@/lib/types';
import type { CharacterMood } from '@/lib/characters';
import { themeOrDefault, type ThemeDef } from '@/lib/themes';
import { memo, useCallback, useState } from 'react';
import { Skull, EyeOff, Bot, BellRing } from 'lucide-react';
import { CharacterCard, CharacterTitle } from '@/components/CharacterCard';
import { VOTE_STEP_MS } from '@/lib/gameCues';
import type { VoteReveal } from '@/lib/useTableCues';
import { useCharacterMoods } from '@/lib/useCharacterMoods';
import { RevokeStamp } from './TableCues';
import { RolePlate, type RoleView } from './LeadershipPlacards';

export type SeatAction = 'nominate' | 'pick' | 'investigate' | 'execute';

interface Props {
  voteReveal: VoteReveal | null;
  revoked: string[];
  snapshot: Snapshot;
  roles: RoleView;
  onTarget: (action: SeatAction, player: PublicPlayer) => void;
  onMarkAfk: (playerId: string) => void;
  onNudge?: (playerId: string) => Promise<boolean>;
  nudgeDisabled?: boolean;
  busy: boolean;
  pending: string | null;
}

export const PlayerCircle = memo(function PlayerCircle({ snapshot, roles, voteReveal, revoked, onTarget, onMarkAfk, onNudge, nudgeDisabled = false, busy, pending }: Props) {
  const [nudged, setNudged] = useState<string[]>([]);
  const [sendingNudge, setSendingNudge] = useState<string[]>([]);
  const nudge = useCallback(async (id: string) => {
    if (!onNudge) return;
    setSendingNudge((ids) => [...ids, id]);
    try {
      if (await onNudge(id)) {
        setNudged((ids) => [...ids, id]);
        window.setTimeout(() => setNudged((ids) => ids.filter((seat) => seat !== id)), 15000);
      }
    } finally {
      setSendingNudge((ids) => ids.filter((seat) => seat !== id));
    }
  }, [onNudge]);
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  const moods = useCharacterMoods(snapshot);
  const isLead = g.presidentId === snapshot.you.id;
  const seatTarget = isLead && (g.phase === 'nominate' || g.phase === 'exec_pick' || g.phase === 'exec_investigate' || g.phase === 'exec_execute');

  const actionable = (playerId: string): SeatAction | null => {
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
    <div className="zd-seats-wrap -m-1 p-1 overflow-hidden">
      <div
        data-gaze={seatTarget ? 'seats' : g.phase === 'exec_peek' ? 'peek' : undefined}
        className="zd-seat-grid"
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
          const plate = isDead ? null : roles.leadId === p.id ? 'lead' : roles.archId === p.id ? 'arch' : null;
          const canMarkAfk = Boolean(g.markAfkIds?.includes(p.id));
          const canNudge = Boolean(onNudge && !nudgeDisabled && p.id !== snapshot.you.id && g.nudgeTargetIds?.includes(p.id) && !nudged.includes(p.id));
          const lastVote = g.phase !== 'vote' ? g.lastVotes?.[p.id] : undefined;
          return (
            <Seat
              key={p.id} p={p} t={t} mood={mood} isDead={isDead} isWaitingOn={isWaitingOn}
              isYou={p.id === snapshot.you.id} action={action} onTarget={onTarget}
              blocked={Boolean(action && pending)} isPending={pending === p.id}
              showAfk={Boolean(p.afk && !roles.over)}
              termLimited={g.phase === 'nominate' && g.termLimited.includes(p.id) && !roles.over && !plate && !isDead}
              investigated={Boolean(g.investigatedIds?.includes(p.id))}
              plate={plate} proposed={plate === 'arch' && roles.proposed} wasRevoked={revoked.includes(p.id)}
              lastVote={lastVote} voteId={lastVote !== undefined ? voteReveal?.id : undefined}
              voteDelay={lastVote !== undefined && voteReveal ? Math.max(0, voteReveal.voters.indexOf(p.id)) * VOTE_STEP_MS : 0}
              canNudge={canNudge} nudgeBusy={canNudge && sendingNudge.includes(p.id)} nudge={nudge}
              canMarkAfk={canMarkAfk} markAfkBusy={canMarkAfk && busy} onMarkAfk={onMarkAfk}
            />
          );
        })}
      </div>
    </div>
  );
});

interface SeatProps {
  p: PublicPlayer;
  t: ThemeDef;
  mood?: CharacterMood;
  isDead: boolean;
  isWaitingOn: boolean;
  isYou: boolean;
  action: SeatAction | null;
  onTarget: Props['onTarget'];
  blocked: boolean;
  isPending: boolean;
  showAfk: boolean;
  termLimited: boolean;
  investigated: boolean;
  plate: 'lead' | 'arch' | null;
  proposed: boolean;
  wasRevoked: boolean;
  lastVote?: boolean;
  voteId?: number;
  voteDelay: number;
  canNudge: boolean;
  nudgeBusy: boolean;
  nudge: (id: string) => Promise<void>;
  canMarkAfk: boolean;
  markAfkBusy: boolean;
  onMarkAfk: Props['onMarkAfk'];
}

const Seat = memo(function Seat({
  p, t, mood, isDead, isWaitingOn, isYou, action, onTarget, blocked, isPending, showAfk,
  termLimited, investigated, plate, proposed, wasRevoked, lastVote, voteId, voteDelay,
  canNudge, nudgeBusy, nudge, canMarkAfk, markAfkBusy, onMarkAfk,
}: SeatProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <button
        onClick={() => { if (action) onTarget(action, p); }}
        disabled={!action || blocked}
        type="button"
        className={`zd-seat relative rounded-xl border text-left transition-transform ${t.panelBorder} ${
          isDead ? 'bg-black/40' : ''
        } ${
          action
            ? 'hover:ring-2 hover:ring-white/50 motion-safe:hover:-translate-y-0.5 cursor-pointer bg-black/40'
            : 'bg-black/20 cursor-default'
        } ${isPending ? 'motion-safe:animate-pulse ring-2 ring-white/50' : ''} ${
          isWaitingOn ? 'ring-2 ring-amber-400/60' : isYou ? 'ring-1 ring-emerald-400/40' : ''
        }`}
      >
        {isWaitingOn && <span aria-hidden="true" className="zd-waiting-pulse pointer-events-none absolute inset-0 rounded-xl ring-1 ring-amber-300/70" />}
        <span className={`zd-seat-portrait shrink-0 ${isDead && mood !== 'revoked' ? 'grayscale opacity-40' : ''}`}>
          <CharacterCard equip={p.equipped} size={64} live quiet={isDead || !isWaitingOn} mood={mood} className="!w-9 !h-9 sm:!w-11 sm:!h-11" />
        </span>
        <div className={`zd-seat-info min-w-0 ${isDead ? 'opacity-50 grayscale' : ''}`}>
          <div className={`text-sm lg:text-base font-semibold truncate flex items-center gap-1.5 ${t.text}`}>
            <span className="truncate">{p.name}</span>
            {p.isBot && <Bot className="w-3.5 h-3.5 shrink-0 text-sky-300/80" aria-label="bot" />}
          </div>
          <CharacterTitle title={p.equipped?.title} />
          <div className="flex items-center gap-1.5 flex-wrap">
            {showAfk && <span className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 text-[10px] font-bold text-amber-200">
              <Bot className="h-3 w-3" aria-hidden="true" /> AFK
            </span>}
            {isDead && (
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-red-400">
                <EyeOff className="w-3 h-3" /> locked out
              </span>
            )}
            {termLimited && (
              <span title="Ineligible for Architect nomination under term limits" className="text-[10px] font-medium text-slate-400">Term-limited</span>
            )}
            {investigated && (
              <span className={`text-[10px] ${t.textDim}`}>checked</span>
            )}
            {lastVote !== undefined && (
              <span
                key={voteId ?? 'last-vote'}
                className={`text-[10px] font-bold uppercase tracking-wide px-1.5 rounded ${voteId !== undefined ? 'animate-zd-vote-tag' : ''} ${lastVote ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}
                style={voteId !== undefined ? { animationDelay: `${voteDelay}ms` } : undefined}
              >
                {lastVote ? 'Approved' : 'Blocked'}
              </span>
            )}
          </div>
        </div>
        {plate && (
          <span className="zd-seat-plate">
            <RolePlate kind={plate} proposed={proposed} />
          </span>
        )}
        {isWaitingOn && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-amber-400 motion-safe:animate-pulse" aria-label="waiting" />}
        {isDead && <Skull className="absolute right-2 top-2 h-3 w-3 text-red-400/60" aria-hidden="true" />}
        {isDead && <RevokeStamp name={p.name} animated={wasRevoked} />}
      </button>
      {canNudge && (
        <button type="button"
          disabled={nudgeBusy}
          onClick={() => void nudge(p.id)}
          aria-label={`Nudge ${p.name}`}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 px-2 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 disabled:opacity-50">
          <BellRing className="h-3 w-3" aria-hidden="true" /> Nudge
        </button>
      )}
      {canMarkAfk && (
        <button type="button" disabled={markAfkBusy} onClick={() => onMarkAfk(p.id)}
          aria-label={`Mark ${p.name} AFK`} className="rounded-lg border border-amber-500/40 px-2 py-1 text-xs text-amber-200 hover:bg-amber-500/15 disabled:opacity-50">
          Mark AFK
        </button>
      )}
    </div>
  );
});
