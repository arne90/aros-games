import { Snapshot, GameView, Side } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { CharacterCard, CharacterTitle } from './CharacterCard';
import { UnlockToast } from './UnlockToast';
import { ShieldCheck, Bug, Hammer, Check, X, Skull, ShieldQuestion, ScrollText } from 'lucide-react';
import { finalNarratorLines } from './TableFlair';
import { PolicyCard } from './PolicyBoard';
import { waitingOnYou } from '@/lib/gameCues';
import { BTC_PAYOUT } from '@/lib/cosmetics';
import { VictoryEffects } from './VictoryEffects';
import { RevokeStamp } from './TableCues';
import { Term } from './Term';
import type { ReactNode } from 'react';
import { useCharacterMoods } from '@/lib/useCharacterMoods';

export { HandPanel } from './HandPanel';

export function GameOver({ snapshot, revoked, onPlayAgain, onLeave, busy, error }: {
  snapshot: Snapshot;
  revoked: string[];
  busy: boolean;
  error: string | null;
  onPlayAgain: () => void;
  onLeave: (decrypt?: boolean) => void;
}) {
  const t = themeOrDefault(snapshot.theme);
  const g: GameView = snapshot.game!;
  const whiteWon = g.winner === 'white';
  const payout = g.practice ? BTC_PAYOUT.practice : BTC_PAYOUT.standard;
  const roleOf = (id: string) => g.reveal?.find((r) => r.id === id)?.role;
  const role = snapshot.you.role ?? roleOf(snapshot.you.id);
  const winner = g.winner;
  const won = role && winner ? (role === 'white' ? 'white' : 'black') === winner : null;
  const moods = useCharacterMoods(snapshot);

  return (
    <div className="relative">
      {won !== null && winner && <VictoryEffects key={`${snapshot.code}:${g.startedAt}:${snapshot.you.id}`} won={won} team={winner} />}
      <div className={`relative ${t.panel} border rounded-2xl p-3 sm:p-4 text-center ${won === false ? 'zd-result-shake' : ''}`}>
        {won !== null && (
          <p className={`mx-auto w-fit rounded border px-3 py-1 font-mono text-xs font-bold tracking-[.18em] ${won
            ? whiteWon ? 'border-emerald-500/60 bg-emerald-950 text-emerald-200' : 'border-red-500/60 bg-red-950 text-rose-200'
            : 'border-rose-900 bg-slate-950 text-rose-200'}`}>
            {won ? whiteWon ? 'PATCH DEPLOYED' : 'SYSTEM OWNED' : 'CONNECTION TERMINATED'}
          </p>
        )}
        <h2 className={`text-2xl font-black mt-2 ${whiteWon ? 'text-emerald-400' : 'text-red-400'}`}>
          {whiteWon ? <ShieldCheck className="mr-1.5 inline h-5 w-5 align-[-.125em]" aria-hidden="true" /> : <Bug className="mr-1.5 inline h-5 w-5 align-[-.125em]" aria-hidden="true" />}
          {whiteWon ? 'White Hats win' : 'Black Hats win'}
        </h2>
        <p className={`mt-2 text-sm ${t.textDim}`}>
          {winText(g.winReason, whiteWon)}
        </p>

        {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
        <div className="flex gap-2 mt-3">
          {snapshot.you.isHost ? (
            <button
              onClick={onPlayAgain}
              disabled={busy}
              className={`flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl px-4 py-2.5 transition-colors disabled:opacity-40`}
            >
              Back to the lobby
            </button>
          ) : (
            <div className={`flex-1 flex items-center justify-center text-sm ${t.textDim}`}>Waiting for the host…</div>
          )}
          <button
            onClick={() => onLeave()}
            disabled={busy}
            className={`px-4 py-2.5 rounded-xl border ${t.panelBorder} ${t.text} hover:bg-white/5 disabled:opacity-40`}
          >
            Leave
          </button>
        </div>

        {finalNarratorLines(g).length > 0 && (
          <div className="mt-3 space-y-1 rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2.5 text-left text-violet-100">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300">
              <ScrollText className="h-3.5 w-3.5" aria-hidden="true" /> Narrator
            </div>
            {finalNarratorLines(g).map((line, i) => <p key={i} className="text-sm italic leading-snug">{line}</p>)}
          </div>
        )}
        <UnlockToast inviteReward={snapshot.you.inviteReward} itemIds={snapshot.you.newUnlocks} newCaches={snapshot.you.newCaches} onDecrypt={() => onLeave(true)} equip={snapshot.players.find((p) => p.id === snapshot.you.id)?.equipped} />
        <details open className="mt-3 text-left">
          <summary className="cursor-pointer rounded-lg border border-white/10 px-2.5 py-2 text-sm font-bold text-slate-100">Reveal all roles</summary>
          <div className="mt-2 space-y-1">
            {g.practice && (
              <p className={`text-xs ${t.textDim} text-center mb-2`}>Practice game with bots: smaller BTC payout.</p>
            )}
            {snapshot.players.map((p, index) => {
              const role = roleOf(p.id);
              const isRoot = role === 'root';
              const isBlack = role === 'black' || role === 'root';
              const youWere = p.id === snapshot.you.id;
              const earned = youWere ? (whiteWon !== isBlack ? payout.win : payout.loss) : null;
              return (
                <div
                  key={p.id}
                  style={{ animationDelay: `${90 + index * 65}ms` }}
                  className={`relative flex items-center gap-2 px-2 py-1.5 rounded-lg border animate-zd-result-row ${t.panelBorder} ${
                    isRoot ? 'ring-2 ring-red-500/60' : ''
                  } ${youWere ? 'bg-white/5' : ''}`}
                >
                  <CharacterCard equip={p.equipped} size={36} animate live mood={moods[p.id]} />
                  {isBlack ? (
                    <Bug className={`w-4 h-4 ${role === 'root' ? 'text-red-400' : 'text-red-400/70'}`} />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-400/80" />
                  )}
                  <div className={`min-w-0 flex-1 text-sm font-semibold ${t.text}`}>
                    <div className="truncate">{p.name}{youWere ? ' (you)' : ''}</div>
                    <CharacterTitle title={p.equipped?.title} animate />
                  </div>
                  {earned !== null && <span className="text-xs text-amber-400 font-mono">+{earned} BTC</span>}
                  <span className={`text-xs uppercase tracking-wide font-bold ${isBlack ? 'text-red-400' : 'text-emerald-400'}`}>
                    {role === 'root' ? 'ROOT' : role === 'black' ? 'Black Hat' : 'White Hat'}
                  </span>
                  {g.winReason === 'root_locked_out' && isRoot && <RevokeStamp name={p.name} animated={revoked.includes(p.id)} />}
                </div>
              );
            })}
          </div>
        </details>
      </div>
    </div>
  );
}

function winText(reason: string | null | undefined, whiteWon: boolean): string {
  switch (reason) {
    case 'patches': return 'The Mainframe is fully patched.';
    case 'root_locked_out': return 'The Root was revoked. The Black Hats are done.';
    case 'exploits': return 'Six Exploits landed. The Mainframe is compromised.';
    case 'root_elected': return 'The Root was elected Architect. The Mainframe is compromised.';
    default:
      return whiteWon
        ? 'The Mainframe held.'
        : 'The Mainframe is compromised. The crew was never who you thought.';
  }
}

export function PhaseHint({ snapshot, quiet = false }: { snapshot: Snapshot; quiet?: boolean }) {
  const hint = phaseText(snapshot);
  if (!hint) return null;
  const you = waitingOnYou(snapshot);
  return (
    <div className={`min-w-0 break-words rounded-xl border px-3 py-2.5 ${you && !quiet
      ? 'border-amber-400/40 bg-amber-400/10 text-amber-100' : 'border-white/10 bg-white/[0.03] text-slate-100'}`}>
      <h3 className="text-lg font-bold leading-tight" aria-live="polite">{hint.title}</h3>
      {hint.detail && <div className="mt-1 text-sm leading-snug text-slate-300">{hint.detail}</div>}
    </div>
  );
}

function phaseText(snapshot: Snapshot): { title: string; detail?: ReactNode } | null {
  const g = snapshot.game!;
  const you = waitingOnYou(snapshot);
  const nameOf = (id: string | null, fallback: string) => snapshot.players.find((p) => p.id === id)?.name ?? fallback;
  const lead = nameOf(g.presidentId, 'the Team Lead');
  const arch = nameOf(g.chancellorId, 'the Architect');
  const action = (name: string, title: string, detail?: ReactNode) => ({
    title: you ? `Your move: ${title}` : `Waiting for ${name}: ${title}`,
    detail,
  });

  switch (g.phase) {
    case 'nominate':
      return action(lead, 'Nominate an Architect', you ? <>Pick an <Term id="architect">Architect</Term> from the seats.</> : 'They are nominating an Architect.');
    case 'debate':
      return action(lead, 'Call the vote', <>
        <strong className="block text-slate-100">Make your case — is this team safe?</strong>
        <span className="mt-1 block">{lead} (<Term id="team-lead">Team Lead</Term>) + {arch} (<Term id="architect">Architect</Term>)</span>
      </>);
    case 'vote': {
      const remaining = (g.waitingIds ?? g.aliveIds.filter((id) => !g.votedIds?.includes(id)))
        .map((id) => nameOf(id, 'another player'));
      if (you) return { title: 'Your move: Vote on the team', detail: 'Approve the team or block it.' };
      return {
        title: remaining.length === 1 ? `Waiting for ${remaining[0]}: Vote on the team` : 'Waiting for votes',
        detail: `${snapshot.you.hasVoted ? 'Your vote is in. ' : ''}${g.votedCount ?? 0}/${g.aliveIds.length} ballots cast.`,
      };
    }
    case 'vote_reveal':
      return { title: 'Waiting for the vote reveal', detail: 'The ballots are sealed.' };
    case 'legislate_president':
      return action(lead, 'Discard one card', 'The two remaining cards go to the Architect.');
    case 'legislate_chancellor':
      return action(arch, 'Play one card', <>Choose which <Term id="patch">Patch</Term> or <Term id="exploit">Exploit</Term> goes on the board.</>);
    case 'veto_proposed':
      return action(lead, 'Decide on the veto', <>The Architect wants to <Term id="veto">discard both cards</Term> without playing either.</>);
    case 'claims':
      return action(lead, 'Hear the claims', 'Team Lead and Architect: tell the table what you saw.');
    case 'exec_investigate':
      return action(lead, 'Run a background check', <><Term id="background-check">Background check</Term>: secretly learn a player’s team. The Lead can lie about what they learned.</>);
    case 'exec_peek':
      return action(lead, 'Peek at the deck', <><Term id="deck-peek">Deck peek</Term>: secretly see the next three cards without changing their order.</>);
    case 'exec_pick':
      return action(lead, 'Pick the next Team Lead', <><Term id="pick-lead">Pick next Lead</Term>: choose who leads the next round instead of following seat order.</>);
    case 'exec_execute':
      return action(lead, 'Pick someone to revoke', <><Term id="revoke">Revoke</Term>: lock a player out of the game. If they’re the Root, White Hats win.</>);
    case 'last_words':
      return action(lead, 'Decide whether to revoke', <><Term id="revoke">Revoke</Term>: lock a player out of the game.</>);
    case 'game_over':
      return null;
  }
}

export function VotePanel({ snapshot, onVote, busy }: {
  snapshot: Snapshot;
  onVote: (approve: boolean) => void;
  busy: boolean;
}) {
  const g = snapshot.game!;
  const t = themeOrDefault(snapshot.theme);
  const votesSoFar = g.votedCount ?? 0;
  const total = snapshot.players.filter((p) => g.aliveIds.includes(p.id)).length;
  const nominee = snapshot.players.find((p) => p.id === g.chancellorId);
  const lead = snapshot.players.find((p) => p.id === g.presidentId);

  return (
    <div className={`${t.panel} border rounded-xl p-2.5`}>
      <div className={`text-sm font-semibold ${t.text} flex items-center gap-2 mb-2`}>
        <Hammer className="w-4 h-4 shrink-0 text-sky-300" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{lead?.name} (Lead) + {nominee?.name ?? '?'} (Architect)</span>
        <span className={`shrink-0 text-xs font-normal ${t.textDim}`}>{votesSoFar}/{total} in</span>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onVote(true)}
          disabled={busy}
          className="flex-1 flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg px-4 py-2.5 disabled:opacity-40"
        >
          <Check className="w-5 h-5" /> Approve
        </button>
        <button
          onClick={() => onVote(false)}
          disabled={busy}
          className="flex-1 flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg px-4 py-2.5 disabled:opacity-40"
        >
          <X className="w-5 h-5" /> Block
        </button>
      </div>
    </div>
  );
}

export function VetoPanel({ snapshot, onDecide, busy }: {
  snapshot: Snapshot;
  onDecide: (accept: boolean) => void;
  busy: boolean;
}) {
  const t = themeOrDefault(snapshot.theme);
  const isLead = snapshot.game!.presidentId === snapshot.you.id;
  if (!isLead) return null;
  return (
    <div className={`${t.panel} border rounded-xl p-2.5`}>
      <div className="flex gap-2">
        <button
          onClick={() => onDecide(true)}
          disabled={busy}
          className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold rounded-lg px-3 py-2.5 text-sm disabled:opacity-40"
        >
          Accept veto
        </button>
        <button
          onClick={() => onDecide(false)}
          disabled={busy}
          className={`flex-1 border ${t.panelBorder} ${t.text} font-bold rounded-lg px-3 py-2.5 text-sm hover:bg-white/5 disabled:opacity-40`}
        >
          Reject — enact a card
        </button>
      </div>
    </div>
  );
}

export function PeekResult({ cards }: { cards: Side[] }) {
  return (
    <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-2.5">
      <div className="text-sm font-semibold text-amber-300 flex items-center gap-2 mb-2">
        <ShieldQuestion className="w-4 h-4" />
        You inspected the next 3 cards. Keep it secret.
      </div>
      <div className="flex gap-2 justify-center">
        {cards.map((s, i) => <PolicyCard key={i} side={s} size="sm" />)}
      </div>
    </div>
  );
}

export function InvestigationResult({ role, targetName }: { role: string; targetName: string }) {
  const isBlack = role === 'black' || role === 'root';
  return (
    <div className={`border rounded-xl p-2.5 ${isBlack ? 'bg-red-500/10 border-red-500/40' : 'bg-emerald-500/10 border-emerald-500/40'}`}>
      <div className="text-sm font-semibold flex items-center gap-2 mb-1 text-white">
        <Skull className="w-4 h-4" />
        Background check: {targetName}
      </div>
      <div className={`text-sm ${isBlack ? 'text-red-300' : 'text-emerald-300'}`}>
        {isBlack ? 'BLACK HAT — they are with the saboteurs.' : 'WHITE HAT — they are (or claim to be) clean.'}
      </div>
      <div className="text-xs text-slate-400 mt-1">Investigation results can be lied about. Use them wisely.</div>
    </div>
  );
}
