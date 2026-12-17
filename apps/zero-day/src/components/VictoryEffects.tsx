import { Component, lazy, Suspense, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import type { Side } from '@/lib/types';

const Fireworks = lazy(() => import('./Fireworks'));

// A stale client may fail to fetch an optional chunk during a deploy. Keep the
// results and action buttons usable even when the decorative effect fails.
class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? null : this.props.children; }
}

export function VictoryEffects({ won, team }: { won: boolean; team: Side }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  if (won) return (
    <CanvasBoundary>
      <Suspense fallback={null}><Fireworks team={team} /></Suspense>
    </CanvasBoundary>
  );
  return (
    <div aria-hidden="true" className="zd-crt-overlay pointer-events-none fixed inset-0 z-20 grid place-items-center overflow-hidden p-4">
      <div className="zd-crt-static absolute inset-0" />
      <div className="zd-crt-band z-[1] w-full border-y border-rose-400/75 bg-[#190e1c]/95 py-5 text-center">
        <p className="zd-crt-text px-2 font-mono text-lg font-black tracking-[.13em] text-rose-100 sm:text-3xl">CONNECTION TERMINATED</p>
        <p className="pt-1 font-mono text-[10px] uppercase tracking-[.27em] text-rose-300">Session closed · 0xDEAD</p>
      </div>
    </div>
  );
}
