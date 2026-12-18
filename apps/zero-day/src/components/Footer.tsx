export function Footer() {
  return (
    <footer className="mx-auto py-2 text-center font-mono text-xs tracking-wide text-slate-400">
      Built by AROS <span className="text-slate-500" aria-hidden="true">·</span>{' '}
      <a href="https://games.aros.com.co/" className="text-emerald-300 underline decoration-emerald-300/40 underline-offset-4 hover:text-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
        All games
      </a>{' '}
      <span className="text-slate-500" aria-hidden="true">·</span>{' '}
      <a href="https://aros.com.co" rel="noopener" className="text-emerald-300 underline decoration-emerald-300/40 underline-offset-4 hover:text-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
        aros.com.co
      </a>
    </footer>
  );
}
