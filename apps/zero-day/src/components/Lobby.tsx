import { useCallback, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Crown, LogOut, Play, Users, Copy, Check, BookOpen, Bot, Plus, Minus, ScrollText, Scale } from 'lucide-react';
import { DebateSeconds, Snapshot, SettingsChange } from '@/lib/types';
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
  onSettings: (change: SettingsChange) => void;
  busy: boolean;
  error: string | null;
  code: string;
}

export function Lobby({ snapshot, onStart, onLeave, onThemeChange, onKick, onAddBots, onSettings, busy, error, code }: Props) {
  const [copied, setCopied] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const closeRules = useCallback(() => setShowRules(false), []);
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
      <PaceSettings snapshot={snapshot} busy={busy} onSettings={onSettings} />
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
            <div key={`empty-${i}`} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border border-dashed ${t.panelBorder} opacity-40`}>
              <div className="w-9 h-9 rounded-full border-2 border-dashed border-slate-600" />
              <div className={`text-sm ${t.textDim}`}>waiting…</div>
            </div>
          ))}
        </div>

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

      <RoomSettingsPanel snapshot={snapshot} busy={busy} count={count} onAddBots={onAddBots} onSettings={onSettings} onThemeChange={onThemeChange} />

      <Footer />

      {showRules && (
        <HowToPlay
          theme={snapshot.theme}
          onThemeChange={onThemeChange}
          canChangeTheme={false}
          onClose={closeRules}
        />
      )}
    </div>
  );
}

const PACES = [
  { id: 'table', title: 'Table talk', description: 'Pauses for debate and claims, synced vote reveal.' },
  { id: 'quick', title: 'Quick play', description: 'The original fast flow, without discussion pauses.' },
] as const;

function PaceSettings({ snapshot, busy, onSettings }: { snapshot: Snapshot; busy: boolean; onSettings: Props['onSettings'] }) {
  const t = themeOrDefault(snapshot.theme);
  const pace = snapshot.settings?.pace ?? 'quick';
  const debateSeconds = snapshot.settings?.debateSeconds ?? 0;
  if (!snapshot.you.isHost) {
    return <p className={`${t.panel} w-full max-w-2xl rounded-xl border px-4 py-3 text-sm ${t.text}`}>
      <strong>Pace: {PACES.find((option) => option.id === pace)?.title ?? 'Quick play'}</strong>
      {pace === 'table' && debateSeconds > 0 && ` · ${debateSeconds}s debate timer`}
    </p>;
  }
  return (
    <fieldset className={`${t.panel} w-full max-w-2xl space-y-3 rounded-2xl border p-4`} disabled={busy}>
      <legend className={`px-2 text-sm font-bold ${t.text}`}>Pace</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PACES.map((option) => (
          <label key={option.id} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-left ${pace === option.id ? 'border-emerald-400/70 bg-emerald-500/10' : `${t.panelBorder} hover:bg-white/5`}`}>
            <input type="radio" name="room-pace" value={option.id} checked={pace === option.id} onChange={() => onSettings({ pace: option.id })} className="mt-1 accent-emerald-400" />
            <span className="min-w-0">
              <span className={`block text-sm font-bold ${t.text}`}>{option.title}{option.id === 'table' && <span className="ml-2 text-xs font-medium text-emerald-300">Recommended</span>}</span>
              <span className={`mt-0.5 block text-xs ${t.textDim}`}>{option.description}</span>
            </span>
          </label>
        ))}
      </div>
      {pace === 'table' && (
        <label className={`flex items-center justify-between gap-3 text-sm font-semibold ${t.text}`}>
          Debate timer
          <select value={debateSeconds} onChange={(e) => onSettings({ debateSeconds: Number(e.target.value) as DebateSeconds })}
            className={`rounded-lg border ${t.panelBorder} bg-slate-950 px-3 py-2 ${t.text}`}>
            <option value={0}>Off</option>
            <option value={30}>30s</option>
            <option value={60}>60s</option>
            <option value={90}>90s</option>
          </select>
        </label>
      )}
    </fieldset>
  );
}

function RoomSettingsPanel({ snapshot, busy, count, onAddBots, onSettings, onThemeChange }: {
  snapshot: Snapshot;
  busy: boolean;
  count: number;
  onAddBots: (count: number) => void;
  onSettings: (change: SettingsChange) => void;
  onThemeChange: (theme: string) => void;
}) {
  const t = themeOrDefault(snapshot.theme);
  const isHost = snapshot.you.isHost;
  const settings = snapshot.settings;
  const bots = snapshot.players.filter((p) => p.isBot).length;
  const suggestion = isHost ? settings?.balanceSuggestion ?? null : null;
  const deck = settings?.deckCounts;
  const stepBtn = `flex h-9 w-9 items-center justify-center rounded-lg border ${t.panelBorder} ${t.text} hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30`;
  const row = `flex flex-wrap items-center justify-between gap-3 rounded-xl border ${t.panelBorder} bg-black/20 px-3 py-2.5`;
  return (
    <section aria-label="Room settings" className="w-full max-w-2xl">
      <details className={`${t.panel} rounded-2xl border p-4`}>
        <summary className={`cursor-pointer font-semibold ${t.text}`}>{isHost ? 'Host options' : 'Room options'}</summary>
        <div className="mt-3 space-y-3">

          {settings && (
            <div className={row}>
              <div className="flex min-w-0 items-start gap-2.5">
                <ScrollText className={`mt-0.5 h-4 w-4 shrink-0 ${t.accent}`} aria-hidden="true" />
                <div>
                  <div id="zd-storyteller-label" className={`text-sm font-semibold ${t.text}`}>Storyteller</div>
                  <div className={`text-xs ${t.textDim}`}>A typed intro and short narrator lines. Text only.</div>
                </div>
              </div>
              {isHost ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.storyteller}
                  aria-labelledby="zd-storyteller-label"
                  disabled={busy}
                  onClick={() => onSettings({ storyteller: !settings.storyteller })}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${settings.storyteller ? 'bg-emerald-500' : 'bg-slate-600'}`}
                >
                  <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform motion-reduce:transition-none ${settings.storyteller ? 'translate-x-5' : ''}`} />
                </button>
              ) : (
                <span className={`text-sm font-semibold ${settings.storyteller ? 'text-emerald-300' : t.textDim}`}>{settings.storyteller ? 'On' : 'Off'}</span>
              )}
            </div>
          )}

          {settings && (
            <div className={row}>
              <div className="flex min-w-0 items-start gap-2.5">
                <Scale className={`mt-0.5 h-4 w-4 shrink-0 ${t.accent}`} aria-hidden="true" />
                <div>
                  <div className={`text-sm font-semibold ${t.text}`}>Team balance</div>
                  <div className={`text-xs ${t.textDim}`} aria-live="polite">
                    {settings.teamCounts.white} White Hats · {settings.teamCounts.black} Black Hats · {settings.teamCounts.root} Root
                    {count < 5 ? ' (preview for 5 players)' : ''}
                    {deck && <div>{deck.exploit} Exploit / {deck.patch} Patch</div>}
                  </div>
                </div>
              </div>
              {isHost ? (
                <div className="flex flex-wrap gap-3">
                  <div className="flex items-center gap-2" role="group" aria-label="Black Hat adjustment">
                    <button type="button" className={stepBtn} aria-label="Fewer Black Hats" disabled={busy || settings.blackBonus <= settings.minBlackBonus}
                      onClick={() => onSettings({ blackBonus: settings.blackBonus - 1 })}><Minus className="h-4 w-4" /></button>
                    <span className={`min-w-[5.5rem] text-center font-mono text-sm ${t.text}`}>Black Hats: {settings.teamCounts.black}</span>
                    {/* Base mixes already sit at the White-majority limit; only show "+" if a table size ever allows it. */}
                    {(settings.maxBlackBonus > 0 || settings.blackBonus < 0) && (
                      <button type="button" className={stepBtn} aria-label="More Black Hats" disabled={busy || settings.blackBonus >= settings.maxBlackBonus}
                        onClick={() => onSettings({ blackBonus: settings.blackBonus + 1 })}><Plus className="h-4 w-4" /></button>
                    )}
                  </div>
                  {deck && (
                    <div className="flex items-center gap-2" role="group" aria-label="Exploit deck adjustment">
                      <button type="button" className={stepBtn} aria-label="Fewer Exploit cards" disabled={busy || settings.exploitBonus <= settings.minExploitBonus}
                        onClick={() => onSettings({ exploitBonus: settings.exploitBonus - 1 })}><Minus className="h-4 w-4" /></button>
                      <span className={`min-w-[7rem] text-center font-mono text-sm ${t.text}`}>Exploit cards: {deck.exploit}</span>
                      <button type="button" className={stepBtn} aria-label="More Exploit cards" disabled={busy || settings.exploitBonus >= settings.maxExploitBonus}
                        onClick={() => onSettings({ exploitBonus: settings.exploitBonus + 1 })}><Plus className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>
              ) : (
                <span className={`text-sm ${t.textDim}`}>{settings.blackBonus === 0 ? 'Standard' : `${settings.blackBonus > 0 ? '+' : ''}${settings.blackBonus} Black Hat`}</span>
              )}
            </div>
          )}

          {suggestion?.change && settings && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-100">
              <p>
                {suggestion.winner === 'white' ? 'White Hats' : 'Black Hats'} won 3 in a row:{' '}
                {suggestion.change.blackBonus !== undefined ? 'remove a Black Hat' : suggestion.winner === 'white' ? 'add an Exploit card to the deck' : 'remove an Exploit card from the deck'}?
              </p>
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => onSettings({ balanceDecision: 'accept', suggestionId: suggestion.id })}
                  className="rounded-lg bg-amber-300 px-3 py-1.5 font-bold text-slate-950 disabled:opacity-50">Accept</button>
                <button type="button" disabled={busy} onClick={() => onSettings({ balanceDecision: 'dismiss', suggestionId: suggestion.id })}
                  className="rounded-lg border border-amber-300/40 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-400/10 disabled:opacity-50">Dismiss</button>
              </div>
            </div>
          )}

          <div className={row}>
            <div className="flex min-w-0 items-start gap-2.5">
              <Bot className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
              <div>
                <div className={`text-sm font-semibold ${t.text}`}>Bots {bots > 0 ? `(${bots} seated)` : ''}</div>
                <div className={`text-xs ${t.textDim}`}>Games with bots pay a smaller BTC reward.</div>
              </div>
            </div>
            {isHost && count < 10 && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onAddBots(1)} disabled={busy}
                  className="flex items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/5 px-3 py-2 text-sm text-sky-200 transition-colors hover:bg-sky-400/15 disabled:opacity-40">
                  <Bot className="h-4 w-4" /> Add a bot
                </button>
                {count < 5 && (
                  <button type="button" onClick={() => onAddBots(5 - count)} disabled={busy}
                    className={`rounded-lg px-3 py-2 text-sm ${t.textDim} transition-colors hover:text-white disabled:opacity-40`}>
                    Fill to 5 with bots
                  </button>
                )}
              </div>
            )}
            {!isHost && <span className={`text-sm ${t.textDim}`}>{bots === 0 ? 'None' : bots}</span>}
          </div>

          <div className={row}>
            <span className={`text-sm font-semibold ${t.text}`}>Room theme</span>
            {isHost ? (
              <div className="flex flex-wrap gap-2">
                {Object.values(THEMES).map((theme) => (
                  <button key={theme.id} type="button" disabled={busy} onClick={() => onThemeChange(theme.id)}
                    aria-pressed={snapshot.theme === theme.id}
                    className={`rounded-lg border px-3 py-1.5 text-sm transition-colors disabled:opacity-50 ${snapshot.theme === theme.id
                      ? `${theme.patchColor} ${theme.patchText} border-transparent font-semibold`
                      : `${t.panelBorder} ${t.text} hover:bg-white/5`}`}>
                    {theme.name}
                  </button>
                ))}
              </div>
            ) : <span className={`text-sm ${t.textDim}`}>{t.name}</span>}
          </div>
        </div>
      </details>
    </section>
  );
}
