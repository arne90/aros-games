// With the README's local emulators and Vite running: node scripts/perf-zero-day.mjs
import { mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const home = homedir();
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_CORE_PATH ?? join(home,
  '.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs')));
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH ?? join(home,
  'Library/Caches/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const appUrl = process.env.PERF_APP_URL ?? 'http://127.0.0.1:4821/zero-day/';
const apiUrl = process.env.PERF_GAME_API_URL ?? 'http://127.0.0.1:5001/demo-zeroday/europe-west1/game';
const pace = process.env.PERF_PACE ?? 'quick';
const expandTable = process.env.PERF_TABLE_VIEW === 'full';
const seconds = Number(process.env.PERF_SECONDS ?? 60);
const shotDir = process.env.PERF_SHOT_DIR;
const cpuRate = 4;
const viewport = { width: 390, height: 844 };
const metrics = ['ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'TaskDuration'];
const round = (n) => Number(n.toFixed(3));
const button = (page, name) => page.getByRole('button', { name, exact: true });
const shotOnly = process.argv.includes('--screenshots-only');

if (pace !== 'quick' && pace !== 'table') throw new Error('PERF_PACE must be quick or table');
if (!Number.isFinite(seconds) || seconds < 1) throw new Error('PERF_SECONDS must be at least one second');
if (shotOnly && !shotDir) throw new Error('Set PERF_SHOT_DIR for --screenshots-only');

async function dismissRole(page) {
  const skip = button(page, 'Skip intro');
  await skip.or(button(page, 'Reveal my role')).waitFor();
  if (await skip.isVisible()) await skip.click();
  await button(page, 'Reveal my role').click();
  await button(page, 'Continue to the table').click();
}

async function startPractice(browser) {
  const host = await browser.newPage({ viewport });
  const viewer = await browser.newPage({ viewport });
  for (const page of [host, viewer]) page.on('pageerror', (error) => console.error(error));
  await host.goto(appUrl);
  await button(host, 'Practice vs bots').click();
  await host.getByPlaceholder('zerocool').fill('Perf Host');
  await button(host, 'Create the room').click();
  const copy = host.getByRole('button', { name: /^Copy room code / });
  const code = (await copy.getAttribute('aria-label')).split(' ').at(-1);
  const paceChoice = host.getByRole('radio', { name: pace === 'quick' ? /^Quick play/ : /^Table talk/ });
  if (!await paceChoice.isChecked()) await paceChoice.click();
  await host.getByText('Host options', { exact: true }).click();
  for (let bots = 4; bots < 8; bots++) {
    await host.getByText(`Bots (${bots} seated)`, { exact: true }).waitFor();
    await button(host, 'Add a bot').click();
  }
  await viewer.goto(appUrl);
  await button(viewer, 'Join a room').click();
  await viewer.getByPlaceholder('XXXXX').fill(code);
  await viewer.getByPlaceholder('zerocool').fill('Perf Viewer');
  await button(viewer, 'Join the room').click();
  await host.getByText(/^10 of 10 hackers connected/).waitFor();
  const cdp = await viewer.context().newCDPSession(viewer);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });

  // The host's unanswered nomination gives a repeatable, full live table with
  // no bot moves during the measurement. First Lead is random; redraw if needed.
  for (let attempt = 0; attempt < 60; attempt++) {
    await button(host, 'Start the heist').click();
    await dismissRole(host);
    if (await host.getByRole('heading', { name: 'Your move: Nominate an Architect' }).isVisible()) {
      await dismissRole(viewer);
      await viewer.getByText('They are nominating an Architect.', { exact: true }).waitFor();
      if (pace === 'table' && expandTable) await button(viewer, 'Show table').click();
      await viewer.getByRole('heading', { name: pace === 'table' && !expandTable ? 'Eyes up — talk it out' : 'Table seats' }).waitFor();
      return { viewer, cdp };
    }
    host.once('dialog', (dialog) => dialog.accept());
    await button(host, 'End game for everyone').click();
  }
  throw new Error('Could not draw the host as first Team Lead');
}

async function readTrace(cdp, stream) {
  let trace = '';
  try {
    while (true) {
      const { data, base64Encoded, eof } = await cdp.send('IO.read', { handle: stream });
      trace += base64Encoded ? Buffer.from(data, 'base64').toString() : data;
      if (eof) return JSON.parse(trace).traceEvents;
    }
  } finally {
    await cdp.send('IO.close', { handle: stream });
  }
}

async function measure(page, cdp) {
  await cdp.send('Performance.enable');
  await cdp.send('Network.enable');
  const requests = new Map();
  let measuring = false;
  cdp.on('Network.requestWillBeSent', ({ requestId, request }) => {
    if (measuring && request.method === 'POST' && request.url === apiUrl) requests.set(requestId, 0);
  });
  cdp.on('Network.dataReceived', ({ requestId, dataLength }) => {
    if (requests.has(requestId)) requests.set(requestId, requests.get(requestId) + dataLength);
  });
  const readMetrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]));
  const traceDone = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.start', { categories: 'devtools.timeline', transferMode: 'ReturnAsStream' });
  const before = await readMetrics();
  const animationSamples = [];
  const start = performance.now();
  measuring = true;
  for (let i = 0; i < seconds; i++) {
    animationSamples.push(await page.evaluate(() => document.getAnimations().length));
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, start + (i + 1) * 1000 - performance.now())));
  }
  measuring = false;
  const duration = (performance.now() - start) / 1000;
  const after = await readMetrics();
  const { stream } = await cdp.send('Tracing.end').then(() => traceDone);
  const events = await readTrace(cdp, stream);
  // Count renderer main-thread Paint task duration, not GPU/raster work.
  const started = before.Timestamp * 1e6;
  const ended = after.Timestamp * 1e6;
  const paintMs = events.filter((event) => event.name === 'Paint' && event.ph === 'X' && event.ts >= started && event.ts <= ended)
    .reduce((sum, event) => sum + event.dur / 1000, 0);
  await page.getByText('They are nominating an Architect.', { exact: true }).waitFor({ timeout: 1000 });
  return {
    scenario: 'Waiting for the human lead to nominate (2 humans, 8 bots)', pace,
    view: pace === 'table' && !expandTable ? 'quiet' : 'full', viewport, cpuRate,
    seconds: round(duration), animationSamples,
    animationsMean: round(animationSamples.reduce((a, b) => a + b, 0) / animationSamples.length),
    gameApiRequests: requests.size, gameApiRequestsPerMinute: round(requests.size * 60 / duration),
    gameApiResponseBodyBytes: [...requests.values()].reduce((a, b) => a + b, 0),
    metricsMs: Object.fromEntries(metrics.map((name) => [name, round((after[name] - before[name]) * 1000)])),
    paintMs: round(paintMs),
  };
}

const browser = await chromium.launch({ executablePath });
try {
  const { viewer, cdp } = await startPractice(browser);
  await viewer.bringToFront();
  if (!shotOnly) console.log(JSON.stringify(await measure(viewer, cdp), null, 2));
  if (shotDir) {
    await mkdir(shotDir, { recursive: true });
    await viewer.screenshot({ path: join(shotDir, 'cool-390.png'), fullPage: true });
    await viewer.setViewportSize({ width: 1440, height: 960 });
    await viewer.screenshot({ path: join(shotDir, 'cool-1440.png'), fullPage: true });
  }
} finally {
  await browser.close();
}
