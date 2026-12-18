import type { GameView, Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { PolicyBoard } from './PolicyBoard';
import { SoundToggle } from './SoundToggle';
import { useTableCues } from '@/lib/useTableCues';
import { VoteBanner } from './TableCues';
import { PlayerCircle } from './PlayerCircle';
import { Footer } from './Footer';
import { GameLog } from './GameLog';
import { LeadershipBar, type RoleView } from './LeadershipPlacards';
import { RoleReveal, RolePeek } from './RoleReveal';
import { GameOver, PhaseHint, HandPanel, VotePanel, VetoPanel, PeekResult, InvestigationResult } from './PhasePanels';
import { LockoutBanner, LockoutModal, NarratorBanner, NudgeToast, isLockedOut, useNarrationBanner, useNudgeAlert } from './TableFlair';
import { EmoteBar, EmoteFloats, useEmoteFloats } from './Emotes';
import { CharacterAvatar, mergeEquip } from '@/lib/characters';
import { LogOut, Power, BellRing, Loader2, VenetianMask } from 'lucide-react';
import { useState } from 'react';

/** Public role state per phase. chancellorId is set at nomination and stays until the round ends. */
function roleView(g: GameView): RoleView {
  if (g.phase === 'game_over') return { leadId: null, archId: null, proposed: false, awaiting: false, over: true };
  const archId = g.phase === 'nominate' ? null : g.chancellorId;
  return {
    leadId: g.presidentId,
    archId,
    proposed: g.phase === 'vote' && !!archId,
    awaiting: g.phase === 'nominate' && !archId,
    over: false,
  };
}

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
  const roles = roleView(g);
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

  const handleExecute = (playerId: string) => {
    const target = snapshot.players.find((p) => p.id === playerId);
    setConfirmTargetName(target?.name ?? '');
    setConfirmExecute(playerId);
  };

  return (
    <div className={`relative isolate min-h-screen ${t.bg}`}>
      <div aria-hidden="true" className={`absolute inset-0 -z-10 pointer-events-none zd-crt ${t.ambience}`} />
      <div className="zd-table-shell">
        <header className={`zd-table-header ${t.bg}`}>
          <div className="flex min-w-0 items-center gap-2">
            {me && <CharacterAvatar equip={mergeEquip(me.equipped)} size={56} className="!w-9 !h-9 shrink-0" />}
            <div className="min-w-0">
              <div className={`text-sm font-bold leading-tight ${t.text}`}>{snapshot.code}</div>
              <div className={`truncate text-[11px] leading-tight ${t.textDim}`}>{isSpectator ? 'Locked out — watching' : 'Zero Day'}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <SoundToggle className={`${t.panelBorder} ${t.textDim} !p-2`} />
            {you.role !== undefined && (
              <button
                type="button"
                onClick={() => setPeekRole(true)}
                className={`flex items-center gap-1.5 p-2 rounded-xl border ${t.panelBorder} ${t.textDim} hover:bg-white/5 transition-colors text-xs font-semibold`}
                aria-label="Show my role"
                title="Show my role"
              >
                <VenetianMask className="w-5 h-5" />
                <span className="hidden lg:inline">Role</span>
              </button>
            )}
            <EmoteBar onEmote={onEmote} disabled={lockedOut} />
            {snapshot.you.isHost && g.phase !== 'game_over' && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('End this game for everyone and return to the lobby?')) onPlayAgain();
                }}
                disabled={busy}
                aria-label="End game for everyone"
                title="End game for everyone"
                className={`flex items-center gap-1.5 p-2 rounded-xl border ${t.panelBorder} ${t.textDim} text-xs font-semibold hover:bg-white/5 transition-colors disabled:opacity-40`}
              >
                <Power className="w-5 h-5" />
                <span className="hidden sm:inline">End</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onLeave()}
              disabled={busy}
              className={`p-2 rounded-xl border ${t.panelBorder} ${t.textDim} hover:bg-white/5 transition-colors disabled:opacity-40`}
              aria-label="Leave room"
              title="Leave room"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        <LeadershipBar snapshot={snapshot} roles={roles} />

        <div className="zd-table-grid" data-phase={g.phase}>
          <div className="zd-table-main">
            <section className="zd-table-board" aria-label="Policy board">
              <div className="relative">
                <PolicyBoard key={g.startedAt} snapshot={snapshot} />
                {vote && g.phase !== 'game_over' && <VoteBanner vote={vote} />}
              </div>
            </section>

            {g.story && g.phase !== 'game_over' && (
              <div className="zd-table-narrator">
                <NarratorBanner line={narration} />
              </div>
            )}

            <section className="zd-table-seats" aria-labelledby="zd-seats-h">
              <h2 id="zd-seats-h" className="zd-table-heading">Table seats</h2>
              <PlayerCircle
                snapshot={snapshot}
                roles={roles}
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
            </section>
          </div>

          <div className="zd-table-rail">
            <section className={`zd-table-action ${t.bg}`} aria-labelledby="zd-action-h">
              <div className="relative">
                <h2 id="zd-action-h" className="zd-table-heading">{g.phase === 'game_over' ? 'Match result' : 'Current action'}</h2>
                {busy && <Loader2 className="absolute right-0 top-0 h-4 w-4 motion-safe:animate-spin text-slate-400" role="status" aria-label="Sending move" />}
              </div>
              <div className="zd-table-action-body space-y-2">
                {g.phase === 'game_over' && (
                  <GameOver snapshot={snapshot} vote={vote} revoked={revoked} busy={busy} error={error} onPlayAgain={onPlayAgain} onLeave={onLeave} />
                )}
                {lockedOut && <LockoutBanner />}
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
                  <div role="alert" className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                    {error}
                  </div>
                )}

                {/* Secret knowledge */}
                <HandPanel snapshot={snapshot} busy={busy} onDiscard={(i) => onMove('discard', { cardIdx: i })} onEnact={(i) => onMove('enact', { cardIdx: i })} onVeto={() => onMove('veto')} />
                {g.phase === 'vote' && !isSpectator && !myVoteIn && (
                  <VotePanel snapshot={snapshot} busy={busy} onVote={(approve) => onMove('vote', { approve })} />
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
                {g.phase !== 'game_over' && (you.sawCards || you.investigation) && (
                  <details open key={you.sawCards ? `peek:${you.sawCards.join()}` : `inv:${you.investigation?.targetId}`} className="rounded-lg border border-sky-400/25 bg-sky-950/30 px-2.5 py-1.5">
                    <summary className="cursor-pointer text-xs font-semibold text-sky-200">{you.sawCards ? 'Private intel · inspected cards' : 'Private intel · background check'}</summary>
                    <div className="space-y-3 pt-2">
                      {you.sawCards && <PeekResult cards={you.sawCards} />}
                      {you.investigation && (
                        <InvestigationResult
                          role={you.investigation.role}
                          targetName={snapshot.players.find((p) => p.id === you.investigation!.targetId)?.name ?? 'Unknown'}
                        />
                      )}
                    </div>
                  </details>
                )}
              </div>
            </section>

            <section className="zd-table-log" aria-label="Game log">
              <GameLog snapshot={snapshot} />
            </section>
          </div>
        </div>
        {g.phase === 'game_over' && <Footer />}
      </div>

      {you.role !== undefined && !lockedOut && g.phase !== 'game_over' && (
        <RoleReveal key={`reveal-${snapshot.code}-${g.startedAt ?? ''}-${you.role}`} snapshot={snapshot} />
      )}

      {peekRole && you.role !== undefined && <RolePeek snapshot={snapshot} onClose={() => setPeekRole(false)} />}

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
