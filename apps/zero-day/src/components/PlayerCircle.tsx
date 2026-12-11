import { Snapshot, GameView } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { Crown, Hammer, Skull, EyeOff, Bot } from 'lucide-react';
import { CharacterAvatar, mergeEquip } from '@/lib/characters';

interface Props {
  snapshot: Snapshot;
  onNominate: (playerId: string) => void;
  onPick: (playerId: string) => void;
  onInvestigate: (playerId: string) => void;
  onExecute: (playerId: string) => void;
  onNudge: (playerId: string) => void;
  pending: string | null;
}

export function PlayerCircle({ snapshot, onNominate, onPick, onInvestigate, onExecute, onNudge, pending }: Props) {
  const t = themeOrDefault(snapshot.theme);
  const g: GameView = snapshot.game!;
  const isLead = g.presidentId === snapshot.you.id;

  const actionable = (playerId: string): null | 'nominate' | 'pick' | 'investigate' | 'execute' => {
    if (!isLead || !snapshot.you.alive) return null;
    if (playerId === snapshot.you.id) return null;
    if (g.deadIds.includes(playerId)) return null;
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
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2 lg:gap-3">
      {snapshot.players.map((p) => {
        const isDead = g.deadIds.includes(p.id);
        const action = actionable(p.id);
        return (
          <button
            key={p.id}
            onClick={() => {
              if (!action || pending) return;
              if (action === 'nominate') onNominate(p.id);
              if (action === 'pick') onPick(p.id);
              if (action === 'investigate') onInvestigate(p.id);
              if (action === 'execute') onExecute(p.id);
            }}
            disabled={!action || !!pending}
            className={`relative flex items-center gap-2.5 p-2 lg:p-2.5 rounded-2xl border text-left transition-all ${t.panelBorder} ${
              isDead ? 'opacity-40 grayscale' : ''
            } ${
              action
                ? 'hover:ring-2 hover:ring-white/50 hover:-translate-y-0.5 cursor-pointer bg-black/40'
                : 'bg-black/20 cursor-default'
            } ${pending === p.id ? 'animate-pulse ring-2 ring-white/50' : ''} ${p.id === snapshot.you.id ? 'ring-1 ring-emerald-400/40' : ''} ${
              g.botTurn && !isDead && (g.phase === 'legislate_chancellor' ? g.chancellorId === p.id : g.phase !== 'vote' && g.presidentId === p.id) && p.isBot ? 'ring-2 ring-amber-400/50' : ''
            }`}
          >
            <CharacterAvatar equip={mergeEquip(p.equipped)} size={64} className="!w-11 !h-11 sm:!w-12 sm:!h-12 lg:!w-16 lg:!h-16" />
            <div className="min-w-0 flex-1">
              <div className={`text-sm lg:text-base font-semibold truncate flex items-center gap-1.5 ${t.text}`}>
                <span className="truncate">{p.name}</span>
                {p.isBot && <Bot className="w-3.5 h-3.5 shrink-0 text-sky-300/80" aria-label="bot" />}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {g.presidentId === p.id && (
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
                    <Crown className="w-3 h-3" /> Lead
                  </span>
                )}
                {g.chancellorId === p.id && (
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-sky-300">
                    <Hammer className="w-3 h-3" /> Architect
                  </span>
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
                  <span className={`text-[10px] font-bold uppercase tracking-wide px-1.5 rounded ${g.lastVotes[p.id] ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>
                    {g.lastVotes[p.id] ? 'Approved' : 'Blocked'}
                  </span>
                )}
              </div>
            </div>
            {isDead && <Skull className="w-4 h-4 text-red-400/60" />}
          </button>
        );
      })}
    </div>
  );
}
