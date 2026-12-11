import { useState } from 'react';
import { Snapshot, RoleKind } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { ShieldCheck, Bug, Eye } from 'lucide-react';

const ROLE_INFO: Record<RoleKind, { title: string; team: 'white' | 'black'; blurb: string }> = {
  white: {
    title: 'White Hat',
    team: 'white',
    blurb: 'You defend the Mainframe. Push 5 Security Patches — or find and revoke the Root.',
  },
  black: {
    title: 'Black Hat',
    team: 'black',
    blurb: 'You sabotage from inside. Land 6 Exploits — or get the Root elected Architect late in the game. Lie well.',
  },
  root: {
    title: 'THE ROOT',
    team: 'black',
    blurb: 'You lead the Black Hats. Survive. If your allies land enough Exploits and elect you Architect, you win instantly.',
  },
};

function dismissKey(snapshot: Snapshot): string {
  return `zd-role-dismiss:${snapshot.code}:${snapshot.you.role ?? ''}`;
}

export function RoleReveal({ snapshot }: { snapshot: Snapshot }) {
  const key = dismissKey(snapshot);
  const [revealed, setRevealed] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const t = themeOrDefault(snapshot.theme);
  const role = snapshot.you.role ?? 'white';
  const info = ROLE_INFO[role];
  const isBlack = info.team === 'black';

  if (dismissed) return null;

  function continueToTable() {
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      // private mode — still dismiss for this mount
    }
    setDismissed(true);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
      <div
        className={`${t.panel} border rounded-3xl p-8 max-w-sm w-full text-center transition-all duration-700 ${
          revealed ? 'opacity-100 scale-100' : 'opacity-75 scale-95'
        }`}
      >
        {!revealed ? (
          <>
            <div className={`text-lg font-semibold ${t.text} mb-2`}>Your secret role</div>
            <p className={`text-sm ${t.textDim} mb-6`}>
              Make sure nobody is looking. Tap the card when it&apos;s just you.
            </p>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="w-40 h-60 mx-auto rounded-2xl bg-slate-800 border-2 border-slate-500 flex items-center justify-center hover:border-white transition-all hover:scale-105 shadow-2xl"
            >
              <Eye className="w-10 h-10 text-slate-400" />
            </button>
          </>
        ) : (
          <>
            <div
              className={`w-40 h-60 mx-auto rounded-2xl border-2 flex flex-col items-center justify-center gap-3 shadow-2xl ${
                isBlack ? 'bg-red-800 border-red-300' : 'bg-emerald-600 border-emerald-300'
              }`}
            >
              {isBlack ? <Bug className="w-12 h-12 text-white" /> : <ShieldCheck className="w-12 h-12 text-white" />}
              <div className="text-xl font-black uppercase tracking-widest text-white">{info.title}</div>
            </div>
            <p className={`mt-5 text-sm leading-relaxed ${t.text}`}>{info.blurb}</p>
            {snapshot.you.allies && snapshot.you.allies.length > 0 && (
              <div className={`mt-4 text-sm ${t.text}`}>
                <span className={`font-semibold ${t.accent}`}>Your allies:</span>{' '}
                {snapshot.you.allies.map((a) => a.name).join(', ')}
              </div>
            )}
            {snapshot.you.allies && snapshot.you.allies.length === 0 && (
              <div className={`mt-4 text-sm ${t.textDim}`}>
                You have no allies. Nobody knows who you are.
              </div>
            )}
            <button
              type="button"
              onClick={continueToTable}
              className="mt-6 w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl px-4 py-3 transition-colors"
            >
              Continue to the table
            </button>
          </>
        )}
      </div>
    </div>
  );
}
