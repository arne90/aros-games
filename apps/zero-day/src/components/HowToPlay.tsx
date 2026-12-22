import { useEffect, useRef, type ReactNode } from 'react';
import { Terminal, Crown, MessagesSquare, Vote, Layers, ShieldCheck, Zap, LayoutGrid, X, ChevronDown } from 'lucide-react';
import { THEMES } from '@/lib/themes';
import { PowerSchedule } from './PolicyBoard';
import { RoundTracker } from './RoundTracker';
import { Term } from './Term';

interface Props {
  theme: string;
  onThemeChange: (t: string) => void;
  canChangeTheme: boolean;
  onClose: () => void;
}

/** Stop the page behind a modal from scrolling, restoring the previous value on close. */
function useBodyScrollLock() {
  useEffect(() => {
    const { body, documentElement: html } = document;
    const prev = { body: body.style.overflow, html: html.style.overflow };
    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';
    return () => { body.style.overflow = prev.body; html.style.overflow = prev.html; };
  }, []);
}

const WALKTHROUGH = [
  { Icon: Crown, title: 'Nominate', description: <><Term id="team-lead">Team Lead</Term> picks an <Term id="architect">Architect</Term>.</> },
  { Icon: MessagesSquare, title: <Term id="debate">Debate</Term>, description: 'In Table talk, discuss whether to trust the pair.' },
  { Icon: Vote, title: 'Vote', description: 'Everyone in play votes. The ballots are revealed together.' },
  { Icon: Layers, title: 'Discard', description: 'The Lead draws three cards and discards one face down.' },
  { Icon: ShieldCheck, title: 'Enact', description: 'The Architect plays one of the two remaining cards.' },
  { Icon: Zap, title: 'Use a power', description: <>An <Term id="exploit">Exploit</Term> can give the Lead a power.</> },
];

function RuleSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rounded-lg border border-white/15 bg-black/20">
      <summary className="group flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 font-semibold hover:bg-white/5 [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-2 border-t border-white/10 px-3 py-2.5">{children}</div>
    </details>
  );
}

/** The full-screen rules modal: owns its backdrop, scroll lock, Escape and close button. */
export function HowToPlay({ theme, onThemeChange, canChangeTheme, onClose }: Props) {
  const t = THEMES[theme] ?? THEMES.terminal;
  const closeRef = useRef<HTMLButtonElement>(null);
  useBodyScrollLock();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => opener?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/95 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="zd-rules-title" onClick={(e) => e.stopPropagation()}
        className={`${t.panel} relative flex max-h-[92vh] max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-2xl border sm:max-h-[90vh] sm:rounded-2xl`}>
        <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
          <Terminal className={`size-6 shrink-0 ${t.accent}`} aria-hidden="true" />
          <h2 id="zd-rules-title" className={`min-w-0 flex-1 text-xl font-bold sm:text-2xl ${t.text}`}>How to Play Zero Day</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close how to play"
            className={`grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 ${t.text} hover:bg-white/10`}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 text-sm leading-relaxed sm:px-6 sm:pb-6 ${t.text}`}>
          <h3 className="mb-2 text-lg font-bold">One round</h3>
          <ol role="list" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {WALKTHROUGH.map(({ Icon, title, description }, i) => (
              <li key={i} className="min-w-0 rounded-xl border border-emerald-400/20 bg-emerald-950/25 p-2.5 sm:p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-emerald-300">
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="font-mono text-xs" aria-hidden="true">0{i + 1}</span>
                </div>
                <h4 className="font-bold">{title}</h4>
                <p className="mt-0.5 text-xs leading-snug text-slate-300 sm:text-sm">{description}</p>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs leading-snug text-slate-300 sm:text-sm">
            <strong>Table talk</strong> pauses for discussion; <strong>Quick play</strong> skips those pauses.
          </p>
          <div className="mb-5 mt-3">
            <p className="mb-1 text-xs text-slate-300">On the table, the round tracker shows where you are:</p>
            <RoundTracker phase="vote" pace="table" />
          </div>

          <h3 className="mb-2 text-base font-bold">Full rules</h3>
          <div className="space-y-2">
            <RuleSection title="Teams & winning">
              <p><Term id="white-hat">White Hats</Term> win by enacting five <Term id="patch">Patches</Term> or by locking out the <Term id="root">Root</Term>.</p>
              <p><Term id="black-hat">Black Hats</Term> win by enacting six <Term id="exploit">Exploits</Term>. If three or more Exploits are on the board and the Root is elected Architect, Black Hats win immediately.</p>
              <p>Black Hats know their allies, including the Root. At tables of 5–6, the Root also knows their allies; at tables of 7+, the Root knows no one. All roles are revealed at game over.</p>
            </RuleSection>
            <RuleSection title="Nominations, votes & cards">
              <p><strong>Term limits:</strong> The last elected Team Lead and Architect can’t be nominated as Architect. With five or fewer players still in, only the previous Architect is blocked.</p>
              <p>A majority of players still in the game must approve the pair. If they don’t, the Lead seat moves on. At three <Term id="failed-votes">failed votes</Term>, the top card is played automatically, no power is used, and term limits reset.</p>
              <p>If the pair is elected, they choose a card in secret. Afterward, Table talk gives them time to make <Term id="claims">Claims</Term> before any power is used or the next round starts.</p>
              <p>After five Exploits, the Architect can suggest a <Term id="veto">Veto</Term>. If the Lead refuses, the Architect must play a card.</p>
            </RuleSection>
            <RuleSection title="Exploit powers">
              <p>The power depends on the number of people who started the game, even if some have been locked out.</p>
              {([['5–6', 5], ['7–8', 7], ['9–10', 9]] as const).map(([range, players]) => (
                <RuleSection key={range} title={`${range} players`}><PowerSchedule players={players} /></RuleSection>
              ))}
              <p>In Table talk, a player picked for <Term id="revoke">Revoke</Term> gets last words before the Lead confirms.</p>
            </RuleSection>
            <RuleSection title="At the table">
              <p><strong>Keep private info private.</strong> Never show your role, hand, <Term id="deck-peek">Deck peek</Term>, or <Term id="background-check">Background check</Term> result. You can say what you saw without showing the screen.</p>
              <p><strong>Locked out?</strong> Don’t speak, react, or hint, even in person. Keep your role secret and watch until the game ends.</p>
              <p><strong>Waiting too long?</strong> After 20 seconds, any other active player can nudge a seat with a quiet ping. Each player can nudge the same seat once every 15 seconds.</p>
              <p><strong>Storyteller and balance.</strong> The host can turn on a text storyteller and adjust the Black Hat count and Exploit deck size within the lobby’s limits. The lobby suggests a rebalance when one side has won three games in a row and a legal change is available.</p>
            </RuleSection>
          </div>

          {canChangeTheme && (
            <div className="mt-6 border-t border-white/10 pt-4">
              <div className={`mb-2 flex items-center gap-2 text-sm ${t.textDim}`}>
                <LayoutGrid className="size-4" aria-hidden="true" /> Host: pick the room&apos;s look
              </div>
              <div className="flex flex-wrap gap-2">
                {Object.values(THEMES).map((th) => (
                  <button key={th.id} type="button" aria-pressed={theme === th.id} onClick={() => onThemeChange(th.id)}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${theme === th.id
                      ? `${th.patchColor} ${th.patchText} border-transparent font-semibold`
                      : `${t.panelBorder} ${t.text} hover:bg-white/5`}`}>
                    {th.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
