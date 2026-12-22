import { useEffect, useRef, useState } from 'react';
import { EyeOff, MessagesSquare, RotateCw } from 'lucide-react';

export const COACH_KEY = 'zd-first-game-coach-v1';
const STEPS = [
  { icon: EyeOff, title: 'This is your secret role', text: 'You’ll see your role on the next screen. Look privately, then hide it. You can check it again with My role.' },
  { icon: RotateCw, title: 'This is a round', text: 'Lead nominates → everyone votes → the pair plays cards → maybe a power.' },
  { icon: MessagesSquare, title: 'Talk! Phones are for secrets', text: 'Argue for a team you trust. After a card is played, compare stories: what did each player see?' },
];

export function FirstGameCoach({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const { icon: Icon, title, text } = STEPS[step];
  const last = step === STEPS.length - 1;
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  function finish() {
    try { localStorage.setItem(COACH_KEY, '1'); } catch { /* Storage may be disabled. */ }
    onDone();
  }
  return (
    <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); finish(); }} aria-labelledby="zd-coach-title"
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-3xl border border-emerald-400/30 bg-slate-950 p-5 text-slate-100 backdrop:bg-black/85 sm:p-7">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-300">First game · {step + 1} of {STEPS.length}</p>
        <button type="button" onClick={finish} className="rounded-lg px-2 py-1.5 text-sm font-semibold text-slate-300 hover:bg-slate-800">Skip intro</button>
      </div>
      <div aria-live="polite">
        <Icon className="mb-3 h-8 w-8 text-emerald-300" aria-hidden="true" />
        <h2 id="zd-coach-title" className="text-2xl font-black leading-tight">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{text}</p>
      </div>
      <button type="button" className="mt-5 w-full rounded-xl bg-emerald-300 px-4 py-3 font-bold text-slate-950 hover:bg-emerald-200"
        onClick={() => last ? finish() : setStep((s) => s + 1)}>{last ? 'Show my secret role' : 'Next'}</button>
    </dialog>
  );
}
