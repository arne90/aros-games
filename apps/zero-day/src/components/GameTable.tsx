import { Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { PolicyBoard } from './PolicyBoard';
import { PlayerCircle } from './PlayerCircle';
import { GameLog } from './GameLog';
import { RoleReveal } from './RoleReveal';
import { GameOver, PhaseHint, HandPanel, VotePanel, VetoPanel, PeekResult, InvestigationResult } from './PhasePanels';
import { EmoteBar, EmoteFloats, useEmoteFloats } from './Emotes';
import { CharacterAvatar, mergeEquip } from '@/lib/characters';
import { LogOut, BellRing, Loader2 } from 'lucide-react';
import { useState } from 'react';

interface Props {
  snapshot: Snapshot;
  onMove: (move: string, extra?: Record<string, unknown>) => void;
  onEmote: (id: string) => void;
  onNudge: (playerId: string) => void;
  onPlayAgain: () => void;
  onLeave: () => void;
  busy: boolean;
  pending: string | null;
  error: string | null;
  latestEmote: { from: string; emoji: string } | null;
}

export function GameTable({
  snapshot, onMove, onEmote, onNudge, onPlayAgain, onLeave, busy, pending, error, latestEmote,
}: Props) {
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  const floats = useEmoteFloats(latestEmote);
  const [confirmExecute, setConfirmExecute] = useState<string | null>(null);
  const [confirmTargetName, setConfirmTargetName] = useState('');

  const you = snapshot.you;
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
    <div className={`min-h-screen ${t.bg} p-3 sm:p-4 lg:p-6`}>
      <div className="max-w-7xl mx-auto space-y-3 lg:space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {me && <CharacterAvatar equip={mergeEquip(me.equipped)} size={56} className="!w-10 !h-10 lg:!w-14 lg:!h-14" />}
            <div>
              <div className={`text-sm lg:text-base font-bold ${t.text}`}>{snapshot.code}</div>
              <div className={`text-xs ${t.textDim}`}>{isSpectator ? 'You are locked out — watch and wait.' : 'Team status'}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <EmoteBar onEmote={onEmote} />
            <button
              onClick={onLeave}
              className={`p-2.5 rounded-xl border ${t.panelBorder} ${t.textDim} hover:bg-white/5 transition-colors`}
              aria-label="Leave room"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid gap-3 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] xl:grid-cols-[minmax(0,1fr)_440px] items-start">
        <div className="space-y-3 lg:space-y-4 min-w-0">
        <PhaseHint snapshot={snapshot} />

        {error && (
          <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <PolicyBoard snapshot={snapshot} />

        {/* Secret knowledge */}
        {you.hand && you.hand.length > 0 && (
          <HandPanel snapshot={snapshot} busy={busy} onDiscard={(i) => onMove('discard', { cardIdx: i })} onEnact={(i) => onMove('enact', { cardIdx: i })} onVeto={() => onMove('veto')} />
        )}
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

        <aside className="space-y-3 lg:space-y-4 lg:sticky lg:top-6">
        <PlayerCircle
          snapshot={snapshot}
          pending={pending}
          onNominate={(id) => onMove('nominate', { playerId: id })}
          onPick={(id) => onMove('pick', { playerId: id })}
          onInvestigate={(id) => onMove('investigate', { playerId: id })}
          onExecute={handleExecute}
          onNudge={onNudge}
        />

        <GameLog snapshot={snapshot} />
        </aside>
        </div>

        {busy && (
          <div className={`flex justify-center ${t.textDim}`}>
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        )}
      </div>

      {you.role !== undefined && g.phase !== 'game_over' && (
        <RoleReveal key={`reveal-${you.role}`} snapshot={snapshot} />
      )}

      {g.phase === 'game_over' && (
        <GameOver snapshot={snapshot} onPlayAgain={onPlayAgain} onLeave={onLeave} />
      )}

      <EmoteFloats floats={floats} />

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
