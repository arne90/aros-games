import { useState } from 'react';
import { Terminal, ShieldAlert, Vote, LayoutGrid, Check, EyeOff } from 'lucide-react';
import { THEMES } from '@/lib/themes';

interface Props {
  theme: string;
  onThemeChange: (t: string) => void;
  canChangeTheme: boolean;
}

const TABS = [
  { id: 'goal', name: 'The Goal', icon: ShieldAlert },
  { id: 'round', name: 'A Round', icon: Vote },
  { id: 'powers', name: 'Powers', icon: Zap },
  { id: 'win', name: 'Winning', icon: Check },
  { id: 'table', name: 'Table Rules', icon: EyeOff },
];

function Zap({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HowToPlay({ theme, onThemeChange, canChangeTheme }: Props) {
  const [tab, setTab] = useState('goal');
  const t = THEMES[theme] ?? THEMES.terminal;

  return (
    <div className={`${t.panel} border rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto`}>
      <div className="flex items-center gap-3 mb-4">
        <Terminal className={`w-6 h-6 ${t.accent}`} />
        <h2 className={`text-2xl font-bold ${t.text}`}>How to Play Zero Day</h2>
      </div>

      <div className="flex gap-2 mb-5 flex-wrap">
        {TABS.map((tabDef) => (
          <button
            key={tabDef.id}
            onClick={() => setTab(tabDef.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              tab === tabDef.id
                ? 'bg-white/10 text-white'
                : `${t.textDim} hover:bg-white/5`
            }`}
          >
            <tabDef.icon className="w-4 h-4" />
            {tabDef.name}
          </button>
        ))}
      </div>

      <div className={`text-sm leading-relaxed space-y-3 ${t.text}`}>
        {tab === 'goal' && (
          <>
            <p>
              Everyone at the table is a hacker in the same crew — but some of you are secretly
              <span className="text-red-400 font-semibold"> Black Hats</span> sabotaging the Mainframe.
              The rest are <span className="text-emerald-400 font-semibold">White Hats</span> trying to keep it patched.
            </p>
            <p>
              Among the Black Hats hides the <span className="text-red-400 font-semibold">Root</span> — their leader.
              White Hats win by pushing 5 Security Patches — or by revoking the Root&apos;s access.
              Black Hats win by landing 6 Zero-Day Exploits — or by making the Root the Architect
              once enough Exploits are on the board.
            </p>
            <p className={t.textDim}>
              5–6 players: Root knows their one ally. 7+ players: Root is on their own.
            </p>
          </>
        )}
        {tab === 'round' && (
          <>
            <p><strong>1. Nominate.</strong> The Team Lead picks an Architect. Term limits apply — the last Team Lead and Architect can&apos;t repeat immediately (with 5 or fewer players alive, only the last Architect is blocked).</p>
            <p><strong>2. Vote.</strong> Everyone votes yes or no at once. Majority yes elects the team. Three failed votes in a row: the top card of the deck is enacted automatically.</p>
            <p><strong>3. Legislate.</strong> The Lead draws 3 cards, secretly discards 1, passes 2 to the Architect. The Architect discards 1 and enacts the other — Patch or Exploit.</p>
            <p><strong>4. Powers.</strong> Exploits on the board grant the Lead dangerous powers: background checks, deck peeks, hand-picking the next Lead, and revoking access.</p>
          </>
        )}
        {tab === 'powers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`${t.textDim} text-left`}>
                  <th className="py-2 pr-4">Exploits</th>
                  <th className="py-2 pr-4">5–6 players</th>
                  <th className="py-2 pr-4">7–8 players</th>
                  <th className="py-2">9–10 players</th>
                </tr>
              </thead>
              <tbody className={t.text}>
                {[
                  ['1st', '—', '—', 'Investigate'],
                  ['2nd', '—', 'Investigate', 'Investigate'],
                  ['3rd', 'Peek', 'Hand-pick Lead', 'Hand-pick Lead'],
                  ['4th', 'Revoke', 'Revoke', 'Revoke'],
                  ['5th', 'Revoke + Veto', 'Revoke + Veto', 'Revoke + Veto'],
                ].map((row) => (
                  <tr key={row[0]} className="border-t border-white/10">
                    {row.map((cell, i) => (
                      <td key={i} className={`py-2 pr-4 ${i === 0 ? 'font-semibold' : ''}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={`mt-3 ${t.textDim}`}>
              <strong>Investigate:</strong> secretly see one player&apos;s true team. <strong>Peek:</strong> secretly see the next 3 cards.
              <strong> Hand-pick:</strong> choose who leads next. <strong>Revoke:</strong> lock a player out of the game.
              If they were the Root, White Hats win instantly. <strong>Veto:</strong> the Architect can propose scrapping the whole hand; if the Lead agrees, nothing is enacted, but the failed-vote tracker still advances by one.
            </p>
          </div>
        )}
        {tab === 'win' && (
          <>
            <p><span className="text-emerald-400 font-semibold">White Hats win</span> when 5 Security Patches are enacted, or when the Root&apos;s access is revoked.</p>
            <p><span className="text-red-400 font-semibold">Black Hats win</span> when 6 Zero-Day Exploits are enacted, or when the Root is elected Architect once 3 or more Exploits are on the board.</p>
            <p className={t.textDim}>At game over, every role is revealed.</p>
          </>
        )}
        {tab === 'table' && (
          <>
            <p><span className="text-red-400 font-semibold">If you are locked out:</span> don&apos;t speak, react or hint. That includes at a live table. Your role stays secret. Watch until the game ends. Reactions and nudges are switched off for you.</p>
            <p><strong>No showing cards.</strong> Your hand and any peek or background-check result are for your eyes only. Say what you like, but never show the screen.</p>
            <p><strong>The Root stays hidden.</strong> Nobody reveals their role during the game, and the Root never admits to it.</p>
            <p><strong>Slow table?</strong> After a player has been waiting to act for 20 seconds, any other active player can nudge their seat. The nudge is a quiet ping on that player&apos;s screen. Each seat can be nudged once every 15 seconds by the same player.</p>
            <p><strong>Storyteller and balance.</strong> The host can switch on a text storyteller that sets the scene for each game, and can adjust the Black Hat count and the number of Exploit cards in the deck within safe limits. After one side wins three games in a row, the lobby suggests a rebalance if a legal change is available.</p>
          </>
        )}
      </div>

      {canChangeTheme && (
        <div className="mt-6 pt-4 border-t border-white/10">
          <div className={`flex items-center gap-2 text-sm ${t.textDim} mb-2`}>
            <LayoutGrid className="w-4 h-4" />
            Host: pick the room&apos;s look
          </div>
          <div className="flex gap-2 flex-wrap">
            {Object.values(THEMES).map((th) => (
              <button
                key={th.id}
                onClick={() => onThemeChange(th.id)}
                className={`px-3 py-1.5 rounded-lg text-sm border transition-all ${
                  theme === th.id
                    ? `${th.patchColor} ${th.patchText} border-transparent font-semibold`
                    : `${t.panelBorder} ${t.text} hover:bg-white/5`
                }`}
              >
                {th.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
