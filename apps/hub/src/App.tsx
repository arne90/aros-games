import { useCallback } from 'react';
import { CabinetControls } from './components/CabinetControls';
import { GameCard } from './components/GameCard';
import { Marquee } from './components/Marquee';
import { ScoreBoard } from './components/ScoreBoard';
import { games } from './games';
import { useArcadeControls } from './hooks/useArcadeControls';
import { useCabinet } from './hooks/useCabinet';
import { useReducedMotion } from './hooks/useReducedMotion';

export default function App() {
  const reducedMotion = useReducedMotion();
  const cabinet = useCabinet();
  const { play } = cabinet;
  const moveSound = useCallback(() => play('move'), [play]);
  const controls = useArcadeControls({
    reducedMotion,
    moveSound,
    insertCoin: cabinet.insertCoin,
    revealSecret: cabinet.revealSecret,
  });

  return (
    <div className="arcade mx-auto" data-attract={controls.attracting} data-secret={cabinet.secretFx} data-touch={navigator.maxTouchPoints > 0}>
      <Marquee reducedMotion={reducedMotion} tapLogo={controls.tapLogo} />
      <main className="cabinet">
        <section aria-labelledby="game-select">
          <div className="cabinet-label">
            <h2 id="game-select">Game select</h2>
            <span className="online"><i aria-hidden="true" /> Cabinet online</span>
          </div>
          <CabinetControls {...cabinet} />
          <div className="cabinet-guidance">
            <p className="keyboard-guide"><span aria-hidden="true">↑ ↓ ← →</span><span className="sr-only">Arrow keys</span> / WASD to move <span aria-hidden="true">·</span> Enter/Space to start</p>
            <p className="touch-guide">Swipe or use arrow keys to select</p>
            {controls.attracting && <p className="attract-banner" aria-hidden="true">✦ Insert coin ✦</p>}
          </div>
          <ul className="game-grid" {...controls.swipe} onClickCapture={(event) => {
            if (event.detail > 0 && performance.now() < controls.suppressClick.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}>
            {games.map((game, index) => (
              <GameCard
                key={game.id}
                game={game}
                index={index}
                selected={controls.selected === index}
                onFocus={() => controls.focusSlot(index)}
                onStart={cabinet.start}
                setTarget={(node) => { controls.targets.current[index] = node; }}
              />
            ))}
          </ul>
        </section>
        <ScoreBoard onStart={cabinet.start} />
      </main>
      <div className="cabinet-notice" role="status">{cabinet.notice}</div>
      <footer className="arcade-footer">
        <span className="footer-rule" aria-hidden="true" />
        <p>Built by AROS <span aria-hidden="true">·</span> <a href="https://aros.com.co">aros.com.co</a></p>
        <span className="footer-rule" aria-hidden="true" />
      </footer>
    </div>
  );
}
