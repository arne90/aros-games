function CoinIcon() {
  return (
    <svg viewBox="0 0 16 16" width="19" height="19" fill="currentColor" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M4 1h8v2h2v2h1v6h-1v2h-2v2H4v-2H2v-2H1V5h1V3h2zm0 2v2H3v6h1v2h8v-2h1V5h-1V3zm3 2h2v6H7z" fillRule="evenodd" />
    </svg>
  );
}

export function CabinetControls({ credits, coinDrop, sound, insertCoin, toggleSound }: {
  credits: number;
  coinDrop: number;
  sound: boolean;
  insertCoin: () => void;
  toggleSound: () => void;
}) {
  return (
    <div className="control-deck">
      <div className="credit-display" aria-live="polite" aria-atomic="true">
        <span>Credits</span> <strong>{String(credits).padStart(2, '0')}</strong>
      </div>
      <button className="coin-slot" type="button" onClick={insertCoin} aria-keyshortcuts="C">
        <span className="coin-slot-mechanism" aria-hidden="true">
          <span className="slot-track" />
          {coinDrop > 0 && <span className="coin-drop" key={coinDrop}><CoinIcon /></span>}
        </span>
        <span>Insert coin</span>
        <kbd aria-hidden="true">C</kbd>
      </button>
      <button className="sound-switch" type="button" onClick={toggleSound} aria-label="Sound" aria-pressed={sound}>
        <span className="sound-led" aria-hidden="true" />
        Sound <strong aria-hidden="true">{sound ? 'On' : 'Off'}</strong>
      </button>
    </div>
  );
}
