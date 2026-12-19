import { useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { games } from '../games';
import { readStorage } from '../storage';

const prefix = 'aros-arcade:scores:';
const scoreGames = games.flatMap((game) => game.status === 'live' && game.hasScores ? [game] : []);
const formatScore = new Intl.NumberFormat('en');

type Score = { initials: string; score: number; at: string };

function isScore(value: unknown): value is Score {
  if (!value || typeof value !== 'object') return false;
  const { initials, score, at } = value as Partial<Score>;
  return typeof initials === 'string' && /^[a-z0-9]{1,3}$/i.test(initials) &&
    typeof score === 'number' && Number.isFinite(score) && score >= 0 &&
    typeof at === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(at) && Number.isFinite(Date.parse(at));
}

function readScores(id: string): Score[] {
  try {
    const parsed: unknown = JSON.parse(readStorage(`${prefix}${id}`) ?? 'null');
    return Array.isArray(parsed) ? parsed.filter(isScore).sort((a, b) => b.score - a.score).slice(0, 5) : [];
  } catch {
    return [];
  }
}

function readBoard() {
  return scoreGames.map((game) => ({ game, scores: readScores(game.id) }));
}

export function ScoreBoard({ onStart }: { onStart: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const [board, setBoard] = useState(readBoard);

  useEffect(() => {
    const update = () => setBoard(readBoard());
    const visible = () => { if (!document.hidden) update(); };
    const storage = (event: StorageEvent) => { if (event.key === null || event.key.startsWith(prefix)) update(); };
    window.addEventListener('focus', update);
    window.addEventListener('pageshow', update);
    window.addEventListener('storage', storage);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('focus', update);
      window.removeEventListener('pageshow', update);
      window.removeEventListener('storage', storage);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);

  const ranked = board.filter(({ scores }) => scores.length > 0);
  return (
    <section className="score-board" aria-labelledby="top-scores">
      <div className="score-heading">
        <h2 id="top-scores">Top Scores</h2>
        <span>Saved on this device</span>
      </div>
      {ranked.length ? ranked.map(({ game, scores }) => (
        <table className="score-table" key={game.id}>
          <caption>{game.title}</caption>
          <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Score</th></tr></thead>
          <tbody>
            {scores.map(({ initials, score, at }, index) => (
              <tr key={`${at}-${index}`}>
                <td>{String(index + 1).padStart(2, '0')}</td>
                <th scope="row">{initials.toUpperCase()}</th>
                <td>{formatScore.format(score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )) : (
        <div className="score-empty">
          <p>No scores yet — be the first</p>
          {scoreGames[0] && <a href={scoreGames[0].href} onClick={onStart}>Play {scoreGames[0].title} <span aria-hidden="true">↗</span></a>}
        </div>
      )}
    </section>
  );
}
