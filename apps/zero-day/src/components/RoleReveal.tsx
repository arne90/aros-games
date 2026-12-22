import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { playSfx } from '@/lib/sfx';
import { Snapshot, RoleKind } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { ShieldCheck, Bug, Eye, ScrollText } from 'lucide-react';
import { StoryTypewriter } from './TableFlair';
import { Term } from './Term';

const ROLE_INFO = {
  white: { title: 'White Hat', term: 'white-hat' },
  black: { title: 'Black Hat', term: 'black-hat' },
  root: { title: 'The Root', term: 'root' },
} as const;

function RootElectionRule() {
  return <>If 3+ <Term id="exploit">Exploits</Term> are on the board and the <Term id="root">Root</Term> is elected <Term id="architect">Architect</Term>, Black Hats win immediately.</>;
}

function dismissKey(snapshot: Snapshot): string {
  const startedAt = snapshot.game?.startedAt;
  // Games started before startedAt existed keep the old key so the reveal doesn't reappear.
  if (startedAt == null) return `zd-role-dismiss:${snapshot.code}:${snapshot.you.role ?? ''}`;
  return `zd-role-dismiss:${snapshot.code}:${startedAt}:${snapshot.you.role ?? ''}`;
}

function RoleFace({ role, className = '' }: { role: RoleKind; className?: string }) {
  const info = ROLE_INFO[role];
  const isBlack = role !== 'white';
  return (
    <div className={`w-40 h-60 mx-auto rounded-2xl border-2 flex flex-col items-center justify-center gap-3 shadow-2xl ${
      isBlack ? 'bg-red-800 border-red-300' : 'bg-emerald-600 border-emerald-300'
    } ${className}`}>
      {isBlack ? <Bug className="w-12 h-12 text-white" /> : <ShieldCheck className="w-12 h-12 text-white" />}
      <div className="text-xl font-black uppercase tracking-widest text-white"><Term id={info.term}>{info.title}</Term></div>
    </div>
  );
}

function RoleDetails({ snapshot, showFace = true }: { snapshot: Snapshot; showFace?: boolean }) {
  const t = themeOrDefault(snapshot.theme);
  const role = snapshot.you.role ?? 'white';
  return (
    <>
      {showFace && <RoleFace role={role} />}
      <p className={`mt-5 text-sm leading-relaxed ${t.text}`}>
        {role === 'white' ? <>Win by enacting five <Term id="patch">Patches</Term> or by locking out the <Term id="root">Root</Term>.</>
          : <>{role === 'black' ? <>Six <Term id="exploit">Exploits</Term> win the game. </>
            : <>You’re the Black Hats’ secret teammate. Stay in the game. </>}<RootElectionRule /></>}
      </p>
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
    </>
  );
}

export function RolePeek({ snapshot, onClose }: { snapshot: Snapshot; onClose: () => void }) {
  const t = themeOrDefault(snapshot.theme);
  return (
    <div role="dialog" aria-modal="true" aria-label="Your role — keep it hidden" className="fixed inset-0 z-50 bg-black/90 overflow-y-auto flex items-center justify-center p-4" onClick={onClose}>
      <div
        className={`${t.panel} border rounded-3xl p-8 max-w-sm w-full text-center max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`text-xs uppercase tracking-widest ${t.textDim} mb-4`}>Your role — keep it hidden</div>
        <RoleDetails snapshot={snapshot} />
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl px-4 py-3 transition-colors"
        >
          Hide
        </button>
      </div>
    </div>
  );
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
  const reduced = useReducedMotion();
  const role = snapshot.you.role ?? 'white';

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
    <div role="dialog" aria-modal="true" aria-label="Your secret role" className="fixed inset-0 z-50 bg-black/95 overflow-y-auto flex items-center justify-center p-4">
      <div className={`${t.panel} border rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center max-h-full overflow-y-auto`}>
        {snapshot.game?.story && (
          <div className="mb-5 rounded-xl border border-violet-400/30 bg-violet-500/10 p-3 text-left text-violet-100">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300">
              <ScrollText className="h-3.5 w-3.5" aria-hidden="true" /> Narrator
            </div>
            <StoryTypewriter text={snapshot.game.story} />
          </div>
        )}
        <div className={`text-lg font-semibold ${t.text} mb-2`}>Your secret role</div>
        <p className={`text-sm ${t.textDim} mb-5`}>
          {revealed ? 'Keep your role hidden.' : 'Make sure nobody is looking. Tap the card when it’s just you.'}
        </p>
        <div className="w-40 h-60 mx-auto [perspective:900px]">
          <motion.div
            className="relative h-full [transform-style:preserve-3d]"
            initial={false}
            animate={{ rotateY: revealed && !reduced ? 180 : 0 }}
            transition={{ duration: 0.55, ease: [0.2, 0.7, 0.25, 1] }}
          >
            {(!revealed || !reduced) && (
              <button
                type="button"
                aria-label="Reveal my role"
                disabled={revealed}
                onClick={() => { playSfx('flip'); setRevealed(true); }}
                className="absolute inset-0 rounded-2xl bg-slate-800 border-2 border-slate-500 flex flex-col gap-3 items-center justify-center hover:border-white shadow-2xl [backface-visibility:hidden]"
              >
                <Eye className="w-10 h-10 text-slate-400" />
                <span className="font-mono text-xs text-slate-300">TAP TO DECRYPT</span>
              </button>
            )}
            {revealed && <RoleFace role={role} className={`absolute inset-0 [backface-visibility:hidden] ${reduced ? '' : '[transform:rotateY(180deg)]'}`} />}
          </motion.div>
        </div>
        {revealed && (
          <>
            <motion.div initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22, delay: 0.21 }}>
              <RoleDetails snapshot={snapshot} showFace={false} />
            </motion.div>
            <button
              type="button"
              autoFocus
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
