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

function FirewallArt() {
  return (
    <svg viewBox="0 0 96 88" className="screen-art" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="none" stroke="currentColor" opacity=".55" d="M2 25V12h13m66 0h13v13M2 63v13h13m66 0h13V63M48 4v5m0 71v4M0 44h7m82 0h7" />
      <path fill="currentColor" opacity=".4" d="M18 10h2v10h-2zm28 2h2v5h-2zm27 0h2v12h-2zM17 43h2v6h-2zm60 1h2v6h-2z" />
      <path fill="currentColor" opacity=".8" fillRule="evenodd" d="M14 24h10v12H14zm3 3v6h4v-6zm25-7h10v10H42zm3 3v4h4v-4zm24 4h10v12H69zm3 3v6h4v-6z" />
      <path fill="currentColor" opacity=".19" d="M43 40h10v4h10v4h7v15h-4v7h-5v5h-7v4H42v-4h-7v-5h-5v-7h-4V48h7v-4h10z" />
      <path fill="currentColor" fillRule="evenodd" d="M43 40h10v4h10v4h7v15h-4v7h-5v5h-7v4H42v-4h-7v-5h-5v-7h-4V48h7v-4h10zm0 4v4H33v4h-3v11h4v7h5v5h18v-5h5v-7h4V52h-3v-4H53v-4z" />
      <path fill="currentColor" d="M51 53h6v4h-4v4h-4v5h-5v-4h-4v-5h5v4h2v-4h4zM46 32h3v7h-3zm-7 1h3v3h-3zm13 1h4v3h-4z" />
      <path fill="#a0f4e3" opacity=".85" d="M12 52h10v10H12zm3 3v4h4v-4zm62 14h9v9h-9zm3 3v3h3v-3z" fillRule="evenodd" />
    </svg>
  );
}

export function GameArt({ id }: { id: string }) {
  if (id === 'zero-day') return <ZeroDayArt />;
  if (id === 'firewall') return <FirewallArt />;
  return <InsertCoinArt />;
}
