import { Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { PolicyBoard } from './PolicyBoard';
import { SoundToggle } from './SoundToggle';
import { useTableCues } from '@/lib/useTableCues';
import { VoteBanner } from './TableCues';
import { PlayerCircle } from './PlayerCircle';
import { GameLog } from './GameLog';
import { RoleReveal, RolePeek } from './RoleReveal';
import { GameOver, PhaseHint, HandPanel, VotePanel, VetoPanel, PeekResult, InvestigationResult } from './PhasePanels';
import { LockoutBanner, LockoutModal, NarratorBanner, NudgeToast, isLockedOut, useNarrationBanner, useNudgeAlert } from './TableFlair';
import { EmoteBar, EmoteFloats, useEmoteFloats } from './Emotes';
import { CharacterAvatar, mergeEquip } from '@/lib/characters';
import { LogOut, BellRing, Loader2, VenetianMask } from 'lucide-react';
import { useState } from 'react';

interface Props {
  snapshot: Snapshot;
  onMove: (move: string, extra?: Record<string, unknown>) => void;
  onEmote: (id: string) => void;
  onNudge: (playerId: string) => Promise<boolean>;
  onMarkAfk: (id: string) => void;
  onBack: () => void;
  onPlayAgain: () => void;
  onLeave: (decrypt?: boolean) => void;
  busy: boolean;
  pending: string | null;
  error: string | null;
  latestEmote: { from: string; emoji: string } | null;
}

export function GameTable({
  snapshot, onMove, onEmote, onNudge, onMarkAfk, onBack, onPlayAgain, onLeave, busy, pending, error, latestEmote,
}: Props) {
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  const floats = useEmoteFloats(latestEmote);
  const { vote, revoked } = useTableCues(snapshot);
  const [confirmExecute, setConfirmExecute] = useState<string | null>(null);
  const [confirmTargetName, setConfirmTargetName] = useState('');
  const [peekRole, setPeekRole] = useState(false);

  const you = snapshot.you;
  const lockedOut = isLockedOut(snapshot);
  const narration = useNarrationBanner(g);
  const nudgeAlert = useNudgeAlert(snapshot);
  const me = snapshot.players.find((p) => p.id === you.id);
  const isSpectator = !g.aliveIds.includes(you.id) && g.phase !== 'game_over';
  // Prefer explicit hasVoted — votedCount is non-null as soon as the ballot opens (even at 0).
  const myVoteIn = g.phase === 'vote' && Boolean(you.hasVoted);

  const actingLead =
    g.presidentId === you.id &&
    g.aliveIds.includes(you.id) &&
    (g.phase === 'nominate' || g.phase.startsWith('exec_'));

  const handleExecute = (playerId: string) => {
    const target = snapshot.players.find((p) => p.id === playerId);
    setConfirmTargetName(target?.name ?? '');
    setConfirmExecute(playerId);
  };

  return (
    <div className={`relative isolate min-h-screen ${t.bg} p-3 sm:p-4 lg:p-6`}>
      <div aria-hidden="true" className={`absolute inset-0 -z-10 pointer-events-none zd-crt ${t.ambience}`} />
      <div className="max-w-7xl mx-auto space-y-3 lg:space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {me && <CharacterAvatar equip={mergeEquip(me.equipped)} size={56} className="!w-10 !h-10 lg:!w-14 lg:!h-14" />}
            <div>
              <div className={`text-sm lg:text-base font-bold ${t.text}`}>{snapshot.code}</div>
              <div className={`text-xs ${t.textDim}`}>{isSpectator ? 'You are locked out — watch and wait.' : 'Team status'}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <SoundToggle className={`${t.panelBorder} ${t.textDim} !p-2 sm:!p-2.5`} />
            {you.role !== undefined && (
              <button
                type="button"
                onClick={() => setPeekRole(true)}
                className={`flex items-center gap-1.5 p-2.5 rounded-xl border ${t.panelBorder} ${t.textDim} hover:bg-white/5 transition-colors text-xs font-semibold`}
                aria-label="Show my role"
              >
                <VenetianMask className="w-5 h-5" />
                <span>My role</span>
              </button>
            )}
            <EmoteBar onEmote={onEmote} disabled={lockedOut} />
            {snapshot.you.isHost && g.phase !== 'game_over' && (
              <button
                onClick={() => {
                  if (window.confirm('End this game for everyone and return to the lobby?')) onPlayAgain();
                }}
                disabled={busy}
                className={`px-3 py-2.5 rounded-xl border ${t.panelBorder} ${t.textDim} text-sm hover:bg-white/5 transition-colors disabled:opacity-40`}
              >
                End game
              </button>
            )}
            <button
              onClick={() => onLeave()}
              disabled={busy}
              className={`p-2.5 rounded-xl border ${t.panelBorder} ${t.textDim} hover:bg-white/5 transition-colors disabled:opacity-40`}
              aria-label="Leave room"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] xl:grid-cols-[minmax(0,1fr)_440px] items-start">
        <div className="space-y-3 lg:space-y-4 min-w-0">
        {lockedOut && g.phase !== 'game_over' && <LockoutBanner />}
        {g.story && g.phase !== 'game_over' && <NarratorBanner line={narration} />}
        <PhaseHint snapshot={snapshot} />
        {you.afk && snapshot.status === 'playing' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
            <p>{g.practice ? 'A bot is covering your seat. This game earns practice rewards.' : 'Your seat is marked AFK. Return before a bot moves to keep standard rewards.'}</p>
            <button type="button" disabled={busy} onClick={onBack} className="rounded-lg bg-amber-300 px-3 py-1.5 font-bold text-slate-950 disabled:opacity-50">I&apos;m back</button>
          </div>
        )}

        {you.wasInvestigated && (
          <div className="text-sm text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            The Team Lead just ran a background check on you.
          </div>
        )}

        {error && g.phase !== 'game_over' && (
          <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="relative">
          <PolicyBoard key={g.startedAt} snapshot={snapshot} />
          {vote && g.phase !== 'game_over' && <VoteBanner vote={vote} />}
        </div>

        {/* Secret knowledge */}
        <HandPanel snapshot={snapshot} busy={busy} onDiscard={(i) => onMove('discard', { cardIdx: i })} onEnact={(i) => onMove('enact', { cardIdx: i })} onVeto={() => onMove('veto')} />
        {g.phase === 'vote' && !isSpectator && !myVoteIn && (
          <VotePanel snapshot={snapshot} busy={busy} onVote={(approve) => onMove('vote', { approve })} />
        )}
        {g.phase === 'vote' && myVoteIn && (
          <div className={`${t.panel} border rounded-2xl p-4 text-sm ${t.textDim}`}>
            Vote in — waiting for the others ({g.votedCount}/{g.aliveIds.length})…
          </div>
        )}
        {g.phase === 'veto_proposed' && (
          <VetoPanel snapshot={snapshot} busy={busy} onDecide={(accept) => onMove('veto_decision', { accept })} />
        )}
        {you.willPeek && g.phase === 'exec_peek' && (
          <button
            onClick={() => onMove('peek')}
            disabled={busy}
            className={`w-full ${t.panel} border rounded-2xl p-4 text-sm font-semibold ${t.text} hover:bg-white/5 disabled:opacity-40`}
          >
            Inspect the next 3 cards
          </button>
        )}
        {you.sawCards && <PeekResult cards={you.sawCards} />}
        {you.investigation && (
          <InvestigationResult
            role={you.investigation.role}
            targetName={snapshot.players.find((p) => p.id === you.investigation!.targetId)?.name ?? 'Unknown'}
          />
        )}
        </div>

        <aside className={actingLead ? 'contents lg:block lg:space-y-4 lg:sticky lg:top-6' : 'space-y-3 lg:space-y-4 lg:sticky lg:top-6'}>
          <div className={actingLead ? 'order-first lg:order-none' : undefined}>
            <PlayerCircle
              snapshot={snapshot}
              voteReveal={vote}
              revoked={revoked}
              pending={pending}
              onNominate={(id) => onMove('nominate', { playerId: id })}
              onPick={(id) => onMove('pick', { playerId: id })}
              onInvestigate={(id) => onMove('investigate', { playerId: id })}
              onExecute={handleExecute}
              onMarkAfk={onMarkAfk}
              onNudge={onNudge}
              nudgeDisabled={lockedOut}
              busy={busy}
            />
          </div>
          <GameLog snapshot={snapshot} />
        </aside>
        </div>

        {busy && (
          <div className={`flex justify-center ${t.textDim}`}>
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        )}
      </div>

      {you.role !== undefined && !lockedOut && g.phase !== 'game_over' && (
        <RoleReveal key={`reveal-${snapshot.code}-${g.startedAt ?? ''}-${you.role}`} snapshot={snapshot} />
      )}

      {peekRole && you.role !== undefined && <RolePeek snapshot={snapshot} onClose={() => setPeekRole(false)} />}

      {g.phase === 'game_over' && (
        <GameOver snapshot={snapshot} vote={vote} revoked={revoked} busy={busy} error={error} onPlayAgain={onPlayAgain} onLeave={onLeave} />
      )}

      <EmoteFloats floats={floats} />
      <NudgeToast alert={!lockedOut && g.waitingIds?.includes(you.id) ? nudgeAlert : null} />
      {lockedOut && g.phase !== 'game_over' && <LockoutModal key={`${snapshot.code}:${g.startedAt ?? ''}:${you.id}`} snapshot={snapshot} />}

      {confirmExecute && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className={`${t.panel} border rounded-2xl p-6 max-w-sm w-full text-center`}>
            <BellRing className="w-8 h-8 text-red-400 mx-auto" />
            <h3 className={`text-lg font-bold ${t.text} mt-2`}>Revoke {confirmTargetName}&apos;s access?</h3>
            <p className={`text-sm ${t.textDim} mt-2`}>
              This cannot be undone. If they are the Root, White Hats win — if not, you may have just helped the Black Hats.
            </p>
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => { onMove('execute', { playerId: confirmExecute }); setConfirmExecute(null); }}
                className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl px-4 py-3"
              >
                Revoke
              </button>
              <button
                onClick={() => setConfirmExecute(null)}
                className={`flex-1 border ${t.panelBorder} ${t.text} font-semibold rounded-xl px-4 py-3 hover:bg-white/5`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
