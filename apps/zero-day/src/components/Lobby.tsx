import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Crown, LogOut, Play, Users, Copy, Check, BookOpen, Bot, Plus } from 'lucide-react';
import { Snapshot } from '@/lib/types';
import { HowToPlay } from './HowToPlay';
import { themeOrDefault, THEMES } from '@/lib/themes';
import { BASES, mergeEquip } from '@/lib/characters';
import { CharacterCard, CharacterTitle } from './CharacterCard';
import { Footer } from './Footer';

export function LobbyHeading() {
  return (
    <header>
      <div className="inline-flex items-center gap-3 mb-3">
        <svg aria-hidden="true" viewBox="0 0 48 48" className="zd-lobby-icon w-12 h-12 text-emerald-300" fill="none">
          <rect x="3" y="7" width="42" height="34" rx="7" fill="#0a251b" stroke="currentColor" strokeOpacity=".6" strokeWidth="1.5" />
          <path d="M4 16h40" stroke="currentColor" opacity=".28" />
          <path d="M9 12h1m4 0h1m4 0h1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path className="zd-lobby-signal" d="m13 22 7 6-7 6m12 0h10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path className="zd-lobby-scan" d="M5 18h38" stroke="#a7f3d0" strokeWidth="1.5" />
        </svg>
        <h1 className="text-5xl font-black text-emerald-100 tracking-tight">ZERO DAY</h1>
      </div>
      <p className="zd-lobby-tagline inline-block font-mono text-emerald-300/85 text-sm">
        <span className="font-mono text-emerald-400" aria-hidden="true">&gt; </span>
        Patch the system. Trust no one.
      </p>
    </header>
  );
}

interface Props {
  snapshot: Snapshot;
  onStart: () => void;
  onLeave: () => void;
  onThemeChange: (t: string) => void;
  onKick: (playerId: string) => void;
  onAddBots: (count: number) => void;
  busy: boolean;
  error: string | null;
  code: string;
}

export function Lobby({ snapshot, onStart, onLeave, onThemeChange, onKick, onAddBots, busy, error, code }: Props) {
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const t = themeOrDefault(snapshot.theme);
  const isHost = snapshot.you.isHost;
  const count = snapshot.players.length;
  const reduced = useReducedMotion();

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className={`min-h-screen ${t.bg} flex flex-col items-center justify-center p-4 gap-4`}>
      <div className={`${t.panel} border rounded-2xl p-6 w-full max-w-2xl`}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className={`text-xs uppercase tracking-widest ${t.textDim} mb-1`}>Room code</div>
            <button
              onClick={copyCode}
              className="flex items-center gap-2 group"
              title="Copy room code"
              aria-label={`Copy room code ${code}`}
            >
              <span key={code} aria-hidden="true" className={`text-2xl sm:text-3xl font-mono font-bold tracking-[0.25em] ${t.text} ${t.accentGroupHover}`}>
                {Array.from(code, (char, i) => <span key={i} className="animate-zd-type" style={{ animationDelay: `${55 * i}ms` }}>{char}</span>)}
              </span>
              {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className={`w-5 h-5 ${t.textDim} group-hover:text-white`} />}
            </button>
          </div>
          <button
            onClick={() => setShowRules(!showRules)}
            className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg border ${t.panelBorder} ${t.text} hover:bg-white/5`}
          >
            <BookOpen className="w-4 h-4" />
            How to play
          </button>
        </div>

        <div className={`flex items-center gap-2 text-sm ${t.textDim} mb-3`}>
          <Users className="w-4 h-4" />
          {count} of 10 hackers connected — need 5 to start
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <AnimatePresence initial={false}>
          {snapshot.players.map((p) => (
            <motion.div
              key={p.id}
              initial={reduced ? { opacity: 0.6 } : { opacity: 0.3, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }}
              transition={{ duration: 0.21, ease: 'easeOut' }}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${t.panelBorder} bg-black/20`}
            >
              <CharacterCard equip={p.equipped} size={40} animate live />
              <div className="flex-1 min-w-0">
                <div className={`font-semibold truncate flex items-center gap-1.5 ${t.text}`}>
                  <span className="truncate">{p.name}</span>
                  {p.isBot && (
                    <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-sky-300 bg-sky-400/10 px-1.5 py-0.5 rounded">
                      <Bot className="w-3 h-3" /> bot
                    </span>
                  )}
                </div>
                <CharacterTitle title={p.equipped?.title} animate />
                <div className={`text-xs truncate ${t.textDim}`}>
                  {BASES.find((b) => b.id === mergeEquip(p.equipped).base)?.name ?? 'Bootcamper'}
                </div>
                {p.isHost && (
                  <div className={`flex items-center gap-1 text-xs ${t.accent}`}>
                    <Crown className="w-3 h-3" /> host
                  </div>
                )}
              </div>
              {isHost && !p.isHost && (
                <button
                  onClick={() => {
                    if (window.confirm(`Remove ${p.name} from the room?`)) onKick(p.id);
                  }}
                  className={`text-xs ${t.textDim} hover:text-red-400 transition-colors`}
                >
                  remove
                </button>
              )}
            </motion.div>
          ))}
          </AnimatePresence>
          {Array.from({ length: Math.max(0, 5 - count) }).map((_, i) => (
            isHost ? (
              <button
                key={`empty-${i}`}
                onClick={() => onAddBots(1)}
                disabled={busy}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border border-dashed ${t.panelBorder} text-left opacity-60 hover:opacity-100 hover:bg-white/5 transition-all disabled:cursor-wait`}
              >
                <div className="w-9 h-9 rounded-full border-2 border-dashed border-slate-600 flex items-center justify-center">
                  <Plus className="w-4 h-4 text-slate-400" />
                </div>
                <div className={`text-sm ${t.textDim}`}>waiting… or fill with a bot</div>
              </button>
            ) : (
            <div
              key={`empty-${i}`}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border border-dashed ${t.panelBorder} opacity-40`}
            >
              <div className="w-9 h-9 rounded-full border-2 border-dashed border-slate-600" />
              <div className={`text-sm ${t.textDim}`}>waiting…</div>
            </div>
            )
          ))}
        </div>

        {isHost && count < 10 && (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              onClick={() => onAddBots(1)}
              disabled={busy}
              className="flex items-center gap-2 text-sm px-3 py-2 rounded-lg border border-sky-400/30 text-sky-200 bg-sky-400/5 hover:bg-sky-400/15 transition-colors disabled:opacity-40"
            >
              <Bot className="w-4 h-4" /> Add a bot
            </button>
            {count < 5 && (
              <button
                onClick={() => onAddBots(5 - count)}
                disabled={busy}
                className={`text-sm px-3 py-2 rounded-lg ${t.textDim} hover:text-white transition-colors disabled:opacity-40`}
              >
                Fill to 5 with bots
              </button>
            )}
            <span className={`text-xs ${t.textDim}`}>Games with bots pay a smaller BTC reward.</span>
          </div>
        )}

        {error && (
          <div className="mt-4 text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          {!isHost && (
            <div className={`flex-1 flex items-center justify-center text-sm ${t.textDim}`}>
              Waiting for the host to start…
            </div>
          )}
          {isHost && (
            <button
              onClick={onStart}
              disabled={busy || count < 5}
              className="flex-1 flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold rounded-xl px-4 py-3 transition-colors"
            >
              <Play className="w-4 h-4" />
              Start the heist
            </button>
          )}
          <button
            onClick={onLeave}
            disabled={busy}
            className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border ${t.panelBorder} ${t.text} hover:bg-white/5 transition-colors`}
          >
            <LogOut className="w-4 h-4" />
            Leave
          </button>
        </div>
      </div>

      {isHost && (
        <div className="w-full max-w-2xl">
          <div className={`${t.panel} border rounded-2xl p-4`}>
            <div className={`text-xs uppercase tracking-widest ${t.textDim} mb-2`}>Room theme</div>
            <div className="flex gap-2 flex-wrap">
              {Object.values(THEMES).map((th) => (
                <button
                  key={th.id}
                  onClick={() => onThemeChange(th.id)}
                  className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${
                    snapshot.theme === th.id
                      ? `${th.patchColor} ${th.patchText} border-transparent font-semibold`
                      : `${t.panelBorder} ${t.text} hover:bg-white/5`
                  }`}
                >
                  {th.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <Footer />

      {showRules && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 overflow-y-auto" onClick={() => setShowRules(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-center max-h-[90vh] overflow-y-auto">
            <HowToPlay
              theme={snapshot.theme}
              onThemeChange={onThemeChange}
              canChangeTheme={isHost}
            />
          </div>
        </div>
      )}
    </div>
  );
}
