import type { CSSProperties } from 'react';

// A deterministic burst: no canvas, timers, or work on subsequent polls.
export function VictoryEffects({ whiteWon }: { whiteWon: boolean }) {
  return (
    <>
      <div aria-hidden="true" className={`pointer-events-none fixed inset-0 animate-zd-sweep ${whiteWon ? 'bg-emerald-500/30' : 'bg-red-500/30'}`} />
      <div aria-hidden="true" className={`pointer-events-none fixed inset-0 z-10 overflow-hidden ${whiteWon ? 'text-emerald-300' : 'text-red-300'}`}>
        {Array.from({ length: 18 }, (_, i) => {
          const angle = (i / 18) * 2 * Math.PI;
          const distance = 55 + ((i * 43) % 120);
          return (
            <span
              key={i}
              className={`absolute top-[6.5rem] left-1/2 block size-3 bg-current animate-zd-confetti ${whiteWon ? 'zd-confetti-shield' : 'zd-confetti-bug'}`}
              style={{
                '--zd-x': `${Math.cos(angle) * distance}px`, '--zd-y': `${Math.sin(angle) * distance + 36}px`,
                '--zd-spin': `${i % 2 ? 110 + i * 19 : -100 - i * 18}deg`, animationDelay: `${140 + (i % 4) * 32}ms`,
              } as CSSProperties}
            />
          );
        })}
      </div>
    </>
  );
}
