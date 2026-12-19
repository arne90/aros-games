import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { MAX_INTEGRITY } from './game/engine';
import { LIMIT, placeScore, readScores, readSound, writeScores, writeSound, type Score } from './game/scores';
import { useField, type Hud, type Phase } from './use-field';

const initialHud: Hud = { score: 0, combo: 0, multiplier: 1, integrity: MAX_INTEGRITY, wideLeft: 0, slowLeft: 0, elapsed: 0 };
const digits = (value: number, length = 2) => String(value).padStart(length, '0');
const time = (seconds: number) => `${digits(Math.floor(seconds / 60))}:${digits(seconds % 60)}`;

function FirewallMark() {
  return <svg className="firewall-mark" viewBox="0 0 96 84" aria-hidden="true" shapeRendering="crispEdges">
    <path d="M30 7H66V12H81V17H88V47H83V57H78V64H69V71H60V77H51V82H45V77H36V71H27V64H18V57H13V47H8V17H15V12H30Z" fill="#17392c" />
    <path d="M31 9H65V15H80V20H86V46H81V56H75V62H66V69H58V75H50V80H46V75H38V69H30V62H21V56H15V46H10V20H16V15H31Z" fill="none" stroke="#519777" strokeWidth="2" />
    <path d="M48 18H53V27H58V34H63V42H69V49H65V55H59V60H37V55H31V49H28V40H34V34H40V27H45V22H48Z" fill="#ff907e" />
    <path d="M49 32H53V40H57V46H61V52H54V58H41V53H37V46H43V40H47V35H49Z" fill="#ffd687" />
    <path d="M31 56H65V61H60V66H52V73H44V66H36V61H31Z" fill="#63d9a1" />
    <path d="M2 32H7V34H2ZM89 33H95V35H89ZM7 57H12V59H7ZM84 57H91V59H84Z" fill="#76f3bb" />
  </svg>;
}

function ScoreTable({ entries, highlight }: { entries: Score[]; highlight?: Score }) {
  return <section className="side-panel hall" aria-labelledby="hall-title">
    <div className="side-heading"><span className="section-index">02</span><h2 id="hall-title">HIGH SCORES</h2><span className="side-tag">LOCAL</span></div>
    <table>
      <thead><tr><th scope="col">#</th><th scope="col">TAG</th><th scope="col">SCORE</th></tr></thead>
      <tbody>{entries.length ? entries.map((entry, i) => <tr key={`${entry.at}:${i}`} className={entry.at === highlight?.at && entry.score === highlight.score && entry.initials === highlight.initials ? 'highlight' : ''}>
        <td>{digits(i + 1)}</td><td>{entry.initials}</td><td>{digits(entry.score, 5)}</td>
      </tr>) : <tr className="empty-score"><td colSpan={3}>No runs logged yet.</td></tr>}</tbody>
    </table>
  </section>;
}

function InitialsPicker({ onSave }: { onSave: (value: string) => void }) {
  const [letters, setLetters] = useState(['A', 'A', 'A']);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const value = letters.join('');

  // Arcade-style: the letters are ready for typing as soon as the game-over screen appears.
  useEffect(() => { requestAnimationFrame(() => input.current?.focus({ preventScroll: true })); }, []);

  function shift(index: number, direction: number) {
    setActive(index);
    setLetters((current) => current.map((letter, i) => i === index
      ? String.fromCharCode(65 + (letter.charCodeAt(0) - 65 + direction + 26) % 26)
      : letter));
  }

  function type(text: string) {
    const typed = text.toUpperCase().replace(/[^A-Z]/g, '');
    if (!typed) return;
    const next = [...letters];
    let index = active;
    for (const letter of typed) { next[index] = letter; index = Math.min(2, index + 1); }
    setLetters(next);
    setActive(index);
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    const moves: Record<string, () => void> = {
      ArrowUp: () => shift(active, 1),
      ArrowDown: () => shift(active, -1),
      ArrowLeft: () => setActive((i) => Math.max(0, i - 1)),
      ArrowRight: () => setActive((i) => Math.min(2, i + 1)),
      Backspace: () => setActive((i) => Math.max(0, i - 1)),
    };
    const move = moves[event.key];
    if (move) { event.preventDefault(); move(); }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave(value);
  }

  return <form className="initials-form" onSubmit={submit}>
    <label htmlFor="initials">ENTER INITIALS</label>
    <div className="letter-bank" onClick={() => input.current?.focus()}>
      {letters.map((letter, i) => <div key={i} className="letter-col">
        <button type="button" className="letter-step" onClick={() => shift(i, 1)} aria-label={`Next letter for position ${i + 1}`}>▲</button>
        <span className={i === active ? 'letter-cell active' : 'letter-cell'} onClick={() => setActive(i)} aria-hidden="true">{letter}</span>
        <button type="button" className="letter-step" onClick={() => shift(i, -1)} aria-label={`Previous letter for position ${i + 1}`}>▼</button>
      </div>)}
      {/* Transparent input keeps typing and the mobile keyboard working; the cells above show the value. */}
      <input id="initials" ref={input} className="letter-input" value="" aria-label={`Initials, currently ${value.split('').join(' ')}`}
        onChange={(event) => type(event.target.value)} onKeyDown={onKey}
        autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-describedby="initials-help" />
    </div>
    <p id="initials-help">Type 3 letters or use the arrows.</p>
    <button className="primary compact" type="submit">SAVE SCORE</button>
  </form>;
}

export function App() {
  const [phase, setPhase] = useState<Phase>('title');
  const [hud, setHud] = useState(initialHud);
  const [scores, setScores] = useState(readScores);
  const [lastRun, setLastRun] = useState<Score>();
  const [saved, setSaved] = useState(false);
  const [sound, setSound] = useState(readSound);
  const board = useRef(scores);
  const stage = useRef<HTMLDivElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const againButton = useRef<HTMLButtonElement>(null);

  const initialsPending = lastRun !== undefined && !saved && scores.some((row) => row.at === lastRun.at && row.score === lastRun.score);
  const field = useField(setHud, setPhase, (result) => {
    // Record a qualifying score right away, so closing the page on GAME OVER doesn't lose it.
    // Non-qualifiers still rewrite the same normalized top ten; no other run data is stored.
    const entry: Score = { initials: 'AAA', score: result.score, at: new Date().toISOString() };
    board.current = placeScore(readScores(), entry);
    writeScores(board.current);
    setScores(board.current);
    setLastRun(entry);
    setSaved(false);
  });

  useEffect(() => { field.audio.current.enabled = sound; }, [field.audio, sound]);
  useEffect(() => {
    if (phase === 'playing') stage.current?.focus({ preventScroll: true });
    if (phase === 'paused') resumeButton.current?.focus({ preventScroll: true });
    if (phase === 'over') resultTitle.current?.focus({ preventScroll: true });
  }, [phase]);

  function toggleSound() {
    const next = !sound;
    field.audio.current.enabled = next;
    if (next) {
      field.audio.current.unlock();
      field.audio.current.play('start');
    } else field.audio.current.mute();
    setSound(next);
    writeSound(next);
  }

  function saveInitials(initials: string) {
    if (lastRun === undefined || !initialsPending) return;
    const entry = { ...lastRun, initials };
    const same = (row: Score) => row.at === lastRun.at && row.score === lastRun.score && row.initials === lastRun.initials;
    const latest = readScores();
    board.current = latest.some(same) ? latest.map((row) => same(row) ? entry : row) : placeScore(latest, entry);
    writeScores(board.current);
    setScores(board.current);
    setLastRun(entry);
    setSaved(true);
    requestAnimationFrame(() => againButton.current?.focus({ preventScroll: true }));
  }

  const stateLabel = phase === 'playing' ? 'LINK ACTIVE' : phase === 'paused' ? 'PAUSED' : phase === 'over' ? 'LINK LOST' : 'STANDBY';

  return <div className="arcade-shell">
    <header className="masthead">
      <a className="back-link" href="/">← <span>AROS ARCADE</span></a>
      <span className="masthead-mark" aria-hidden="true">SECURE TERMINAL <b>//</b> 02</span>
      <button className="utility sound" type="button" onClick={toggleSound} aria-label="Sound" aria-pressed={sound}>SOUND <strong>{sound ? 'ON' : 'OFF'}</strong></button>
    </header>
    <main>
      <div className="machine-heading">
        <div><p className="eyebrow">NETWORK DEFENSE <span>//</span> CABINET 02</p><h1>FIREWALL</h1></div>
        <div className={`link-state ${phase}`}><i aria-hidden="true" />{stateLabel}</div>
      </div>
      <div className="machine-layout">
        <section className="cabinet" aria-label="Firewall cabinet">
          <div className="hud" role="group" aria-label="Run stats">
            <div className="readout"><span>SCORE</span><strong data-testid="score">{digits(hud.score, 5)}</strong></div>
            <div className="readout"><span>COMBO</span><strong>×{hud.multiplier}<small>{hud.combo} HIT</small></strong></div>
            <div className="readout integrity"><span>INTEGRITY</span><strong><span className="sr-only">{hud.integrity} of {MAX_INTEGRITY}</span><span className="integrity-cells" aria-hidden="true">{Array.from({ length: MAX_INTEGRITY }, (_, i) => <i key={i} className={i < hud.integrity ? 'full' : ''} />)}</span></strong></div>
            <button type="button" className="utility pause" aria-label="Pause game" disabled={phase !== 'playing'} onClick={() => field.pause.current()}>Ⅱ</button>
          </div>
          <div className={`stage ${phase === 'over' ? 'result-stage' : ''}`} tabIndex={-1} ref={stage} role="group" aria-label="Packet playfield">
            <canvas ref={field.canvas} aria-hidden="true" />
            <div className="scanlines" aria-hidden="true" />
            {phase === 'title' && <div className="overlay title-overlay"><div className="overlay-panel title-panel">
              <FirewallMark />
              <p className="eyebrow">INTRUSION DETECTED</p>
              <h2>DEFEND THE CORE</h2>
              <p>Block hostile packets.<br />Let clean traffic through.</p>
              <button className="primary" type="button" onClick={() => field.play.current()}><span aria-hidden="true">▶</span> PRESS START</button>
            </div></div>}
            {phase === 'paused' && <div className="overlay"><div className="overlay-panel pause-panel">
              <p className="eyebrow">TRAFFIC SUSPENDED</p><h2>PAUSED</h2><p>Your run is on hold.</p>
              <button ref={resumeButton} className="primary" type="button" onClick={() => field.resume.current()}><span aria-hidden="true">▶</span> RESUME</button>
            </div></div>}
            {phase === 'over' && <div className="overlay result-overlay"><div className="overlay-panel result-panel">
              <p className="eyebrow breach-label">CORE OFFLINE</p>
              <h2 ref={resultTitle} tabIndex={-1}>GAME OVER</h2>
              <p className="final-score">FINAL SCORE <strong>{digits(hud.score, 5)}</strong></p>
              {initialsPending && <InitialsPicker onSave={saveInitials} />}
              {saved && <p className="run-note" role="status">Score saved.</p>}
              {!saved && !initialsPending && <p className="run-note">Outside the local top {LIMIT}.</p>}
              <div className="result-actions">
                <button ref={againButton} className={initialsPending ? 'utility' : 'primary compact'} type="button" onClick={() => field.play.current()}>PLAY AGAIN</button>
                <a className="utility" href="/">BACK TO ARCADE</a>
              </div>
            </div></div>}
          </div>
          <div className="feed-bar"><span><i aria-hidden="true" /> {hud.wideLeft ? `WIDE ${hud.wideLeft}s` : hud.slowLeft ? `THROTTLE ${hud.slowLeft}s` : 'FIREWALL ONLINE'}{hud.wideLeft > 0 && hud.slowLeft > 0 && ` / THROTTLE ${hud.slowLeft}s`}</span><span>{time(hud.elapsed)} <b>UPTIME</b></span></div>
        </section>
        <aside className="mission-sidebar">
          <section className="side-panel protocol" aria-labelledby="protocol-title">
            <div className="side-heading"><span className="section-index">01</span><h2 id="protocol-title">PACKET RULES</h2></div>
            <ul className="rules">
              <li><span className="packet-icon malicious" aria-hidden="true">×</span><div><strong>Block hostile</strong><small>Miss one: lose 1 integrity.</small></div></li>
              <li><span className="packet-icon clean" aria-hidden="true">✓</span><div><strong>Let clean pass</strong><small>Block one: lose 1 point &amp; combo.</small></div></li>
              <li><span className="packet-icon bonus" aria-hidden="true">+</span><div><strong>Catch upgrades</strong><small>Wide shield, throttle, or +1 integrity.</small></div></li>
            </ul>
            <p className="combo-line">Keep the streak to earn up to <b>×5</b>.</p>
          </section>
          <ScoreTable entries={scores} highlight={phase === 'over' ? lastRun : undefined} />
        </aside>
      </div>
      <div className="control-rail" aria-label="Controls">
        <span><span className="keys"><kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd></span> MOVE</span>
        <span><b>DRAG</b> MOUSE / TOUCH</span>
        <span><span className="keys"><kbd>P</kbd> / <kbd>ESC</kbd></span> PAUSE</span>
      </div>
    </main>
    <footer><span>AROS ARCADE <b>//</b> FIREWALL</span><a href="/">BACK TO ARCADE ↗</a></footer>
  </div>;
}
