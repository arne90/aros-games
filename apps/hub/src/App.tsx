import type { CSSProperties } from 'react';
import { games } from './games';

function ZeroDayArt() {
  return (
    <svg viewBox="0 0 96 88" className="screen-art" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="none" stroke="currentColor" opacity=".55" d="M2 25V12h13m66 0h13v13M2 63v13h13m66 0h13V63M48 4v7m0 65v8M0 44h7m82 0h7" />
      <path fill="currentColor" opacity=".16" d="M37 18h22v4h11v4h8v27h-4v10h-6v8h-9v5H37v-5h-9v-8h-6V53h-4V26h8v-4h11z" />
      <path fill="currentColor" d="M37 18h22v4h11v4h8v27h-4v10h-6v8h-9v5H37v-5h-9v-8h-6V53h-4V26h8v-4h11zm0 4v4H26v4h-4v23h4v10h6v4h5v5h22v-5h5v-4h6V53h4V30h-4v-4H59v-4z" fillRule="evenodd" />
      <path fill="currentColor" d="M35 42h5v-5h16v5h5v5h5v5h-5v5h-5v5H40v-5h-5v-5h-5v-5h5zm9 0v5h-4v5h4v5h8v-5h4v-5h-4v-5z" fillRule="evenodd" />
      <path fill="currentColor" opacity=".6" d="M10 31h4v4h-4zm72 26h4v4h-4zM46 47h4v5h-4z" />
    </svg>
  );
}

function InsertCoinArt() {
  return (
    <svg viewBox="0 0 64 64" className="coin-art" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="currentColor" d="M19 4h26v5h7v7h6v32h-6v7h-7v5H19v-5h-7v-7H6V16h6V9h7zm0 5v5h-5v6h-3v24h3v6h5v5h26v-5h5v-6h3V20h-3v-6h-5V9z" fillRule="evenodd" />
      <path fill="currentColor" opacity=".65" d="M29 19h6v10h10v6H35v10h-6V35H19v-6h10z" />
    </svg>
  );
}

export default function App() {
  return (
    <div className="arcade mx-auto">
      <header className="marquee">
        <div className="marquee-face">
          <span className="marquee-stripes" aria-hidden="true" />
          <div>
            <p className="marquee-kicker">The AROS game cabinet</p>
            <h1>AROS <span>ARCADE</span></h1>
            <p className="marquee-subtitle">An independent collection of games</p>
          </div>
          <span className="marquee-stripes" aria-hidden="true" />
        </div>
      </header>

      <main className="cabinet" aria-labelledby="game-select">
        <div className="cabinet-label">
          <h2 id="game-select">Game select</h2>
          <span className="online"><span aria-hidden="true" /> Cabinet online</span>
        </div>
        <ul className="game-grid">
          {games.map((game, index) => (
            <li key={game.id}>
              <article className={`game-card game-card--${game.status}`} style={{ '--accent': game.accent } as CSSProperties} aria-labelledby={`${game.id}-title`}>
                <div className="slot-label">
                  <span>Slot {String(index + 1).padStart(2, '0')}</span>
                  <span>{game.status === 'live' ? 'Ready to play' : 'On standby'}</span>
                </div>
                {game.status === 'live' ? (
                  <>
                    {game.id === 'zero-day' && <div className="game-screen" aria-hidden="true"><ZeroDayArt /></div>}
                    <div className="game-copy">
                      <h3 id={`${game.id}-title`}>{game.title}</h3>
                      <p className="tagline">{game.tagline}</p>
                      <p className="players">{game.players}</p>
                    </div>
                    <a className="start-button" href={game.href} aria-label={`Press start: ${game.title}`}>
                      <span className="start-arrow" aria-hidden="true" /> Press Start
                    </a>
                  </>
                ) : (
                  <div className="standby">
                    <InsertCoinArt />
                    <h3 id={`${game.id}-title`}>{game.title}</h3>
                    <p>{game.tagline}</p>
                  </div>
                )}
              </article>
            </li>
          ))}
        </ul>
      </main>

      <footer className="arcade-footer">
        <span className="footer-rule" aria-hidden="true" />
        <p>Built by AROS <span aria-hidden="true">·</span> <a href="https://aros.com.co">aros.com.co</a></p>
        <span className="footer-rule" aria-hidden="true" />
      </footer>
    </div>
  );
}
