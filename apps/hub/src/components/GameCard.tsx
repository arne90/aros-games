import type { CSSProperties, MouseEvent } from 'react';
import type { Game } from '../games';
import { GameArt } from './GameArt';

type Props = {
  game: Game;
  index: number;
  selected: boolean;
  onFocus: () => void;
  onStart: (event: MouseEvent<HTMLAnchorElement>) => void;
  setTarget: (target: HTMLElement | null) => void;
};

export function GameCard({ game, index, selected, onFocus, onStart, setTarget }: Props) {
  return (
    <li data-game-slot onFocus={onFocus}>
      <article
        className={`game-card game-card--${game.status}`}
        data-selected={selected}
        style={{ '--accent': game.accent } as CSSProperties}
        aria-labelledby={`${game.id}-title`}
        ref={game.status === 'soon' ? setTarget : undefined}
        tabIndex={game.status === 'soon' ? -1 : undefined}
        aria-describedby={game.status === 'soon' ? `${game.id}-description` : undefined}
      >
        <div className="slot-label">
          <span>Slot {String(index + 1).padStart(2, '0')}</span>
          <span><i aria-hidden="true" />{game.status === 'live' ? 'Ready to play' : 'On standby'}</span>
        </div>
        {game.status === 'live' ? (
          <>
            <div className="game-screen" aria-hidden="true"><GameArt id={game.id} /></div>
            <div className="game-copy">
              <h3 id={`${game.id}-title`}>{game.title}</h3>
              <p className="tagline">{game.tagline}</p>
              <p className="players">{game.players}</p>
            </div>
            <a className="start-button" href={game.href} ref={setTarget} aria-label={`Press start: ${game.title}`} onClick={onStart}>
              <span className="start-arrow" aria-hidden="true" /> Press Start
            </a>
          </>
        ) : (
          <div className="standby">
            <GameArt id={game.id} />
            <h3 id={`${game.id}-title`}>{game.title}</h3>
            <p id={`${game.id}-description`}>{game.tagline}</p>
          </div>
        )}
      </article>
    </li>
  );
}
