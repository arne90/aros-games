import { useEffect, useState } from 'react';

const taglines = [
  'Built after hours. Played in browsers.',
  'No downloads. No ads. Just games.',
  'High scores are saved. Bragging rights are not.',
  'Insert coin to continue…',
  'All games made in Norway by AROS.',
];

export function Marquee({ reducedMotion, tapLogo }: { reducedMotion: boolean; tapLogo: () => void }) {
  const [line, setLine] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => setLine((index) => (index + 1) % taglines.length), 4000);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  return (
    <header className="marquee">
      <div className="marquee-face">
        <span className="marquee-stripes" aria-hidden="true" />
        <div className="marquee-copy">
          <p className="marquee-kicker">The AROS game cabinet</p>
          <h1 onClick={tapLogo}>AROS <span>ARCADE</span></h1>
          <p className="marquee-subtitle">
            <span className="sr-only">Independent browser games made in Norway by AROS.</span>
            <span aria-live="off" aria-hidden="true" key={reducedMotion ? 0 : line}>{taglines[reducedMotion ? 0 : line]}</span>
          </p>
        </div>
        <span className="marquee-stripes" aria-hidden="true" />
      </div>
    </header>
  );
}
