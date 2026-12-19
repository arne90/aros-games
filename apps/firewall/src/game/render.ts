import { CORE_Y, HEIGHT, LANES, SHIELD_Y, WIDTH, laneX, type GameEvent, type GameState, type PacketKind } from './engine';

const colors: Record<PacketKind, [string, string]> = {
  clean: ['#12ad7d', '#a8ffdb'], malicious: ['#ca2350', '#ffbcc4'],
  wide: ['#ba8e19', '#ffe8a6'], slow: ['#408ee9', '#c4e7ff'], patch: ['#ba8e19', '#ffe8a6'],
};

const icons: Record<PacketKind, string[]> = {
  clean: ['00001', '00010', '10100', '01000'],
  malicious: ['10001', '01010', '00100', '01010', '10001'],
  wide: ['10001', '11111', '10001'],
  slow: ['11111', '01010', '00100', '01010', '11111'],
  patch: ['00100', '00100', '11111', '00100', '00100'],
};

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, color: string, size = 10) {
  ctx.font = `700 ${size}px ui-monospace, monospace`;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function sprite(ctx: CanvasRenderingContext2D, kind: PacketKind, x: number, y: number, t: number, reduced: boolean) {
  const [ink, glyph] = colors[kind];
  ctx.save();
  ctx.globalAlpha *= .36;
  rect(ctx, ink, x - 1, y - 25, 2, 15);
  rect(ctx, ink, x - 7, y - 19, 2, 7);
  rect(ctx, ink, x + 5, y - 30, 2, 13);
  ctx.restore();
  const hostile = kind === 'malicious';
  rect(ctx, '#071211', x - 12, y - 9, 24, 18);
  rect(ctx, ink, x - 9, y - 11, 18, 22);
  rect(ctx, ink, x - 11, y - 8, 22, 16);
  rect(ctx, glyph, x - 7, y - 10, 14, 2);
  const icon = icons[kind];
  icon.forEach((row, i) => [...row].forEach((pixel, j) => {
    if (pixel === '1') rect(ctx, glyph, x - 5 + j * 2, y - icon.length + i * 2, 2, 2);
  }));
  if (hostile) {
    const offset = reduced ? 0 : Math.floor(t * 13 + x) % 4;
    rect(ctx, glyph, x - 15 - offset, y + 3, 5, 2);
    rect(ctx, ink, x + 8 + offset, y - 4, 8, 2);
  }
}

export type RenderEffect = GameEvent & { born: number };

export function drawField(
  ctx: CanvasRenderingContext2D,
  state: GameState | null,
  effects: RenderEffect[],
  reduced: boolean,
) {
  const runTime = state?.elapsed ?? 0;
  const lastBreach = [...effects].reverse().find((event) => event.kind === 'breach');
  const shudder = lastBreach && runTime - lastBreach.born < .24 && !reduced;
  const scaleX = ctx.canvas.width / WIDTH;
  const scaleY = ctx.canvas.height / HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#091514';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = ctx.createRadialGradient(WIDTH / 2, HEIGHT * .58, 15, WIDTH / 2, HEIGHT * .53, WIDTH * .62);
  glow.addColorStop(0, '#142f29');
  glow.addColorStop(1, '#07100f');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.save();
  if (shudder) ctx.translate(Math.sin(runTime * 110) * 3, 0);
  for (let lane = 0; lane < LANES; lane++) {
    const x = laneX(lane);
    rect(ctx, '#234039', x - 24, 23, 48, 1);
    rect(ctx, '#4f806b', x - 3, 23, 6, 2);
    rect(ctx, '#19312c', x - 33, 37, 1, SHIELD_Y - 49);
    text(ctx, `0${lane + 1}`, x - 6, 16, '#739487', 9);
    for (let y = 55; y < SHIELD_Y - 10; y += 32) rect(ctx, '#234239', x, y, 1, 8);
  }
  rect(ctx, '#19312c', laneX(LANES - 1) + 33, 37, 1, SHIELD_Y - 49);
  for (let y = 63; y < SHIELD_Y; y += 32) rect(ctx, '#19322b', 14, y, 4, 1);
  for (let y = 63; y < SHIELD_Y; y += 32) rect(ctx, '#19322b', WIDTH - 18, y, 4, 1);

  rect(ctx, '#1c3931', 17, SHIELD_Y, WIDTH - 34, 1);
  for (let x = 25; x < WIDTH - 24; x += 14) rect(ctx, '#467164', x, SHIELD_Y, 5, 1);
  rect(ctx, '#132c26', 0, CORE_Y - 10, WIDTH, HEIGHT - CORE_Y + 10);
  rect(ctx, '#3a6451', 0, CORE_Y - 10, WIDTH, 1);
  for (let x = 12; x < WIDTH - 12; x += 11) {
    rect(ctx, '#2b4d40', x, CORE_Y - 6, 5, 2);
  }
  const coreColor = lastBreach && runTime - lastBreach.born < .75 ? '#ff8e9b' : '#9fe5c2';
  const label = 'PROTECTED CORE';
  ctx.textAlign = 'center';
  text(ctx, label, WIDTH / 2, CORE_Y + 15, coreColor, 11);
  ctx.textAlign = 'left';
  for (const x of [WIDTH / 2 - 68, WIDTH / 2 + 64]) rect(ctx, coreColor, x, CORE_Y + 8, 4, 5);

  if (state) {
    for (const packet of state.packets) sprite(ctx, packet.kind, packet.x, packet.y, runTime, reduced);
  } else {
    [[0, 96, 'malicious'], [1, 292, 'clean'], [5, 78, 'clean'], [6, 249, 'malicious']].forEach(([lane, y, kind]) => {
      ctx.save();
      ctx.globalAlpha = .67;
      sprite(ctx, kind as PacketKind, laneX(Number(lane)), Number(y), 0, reduced);
      ctx.restore();
    });
  }
  const shieldWidth = state?.shieldWidth ?? 78;
  const left = (state?.shieldX ?? WIDTH / 2) - shieldWidth / 2;
  rect(ctx, '#2c6956', left - 3, SHIELD_Y - 3, shieldWidth + 6, 7);
  rect(ctx, '#569a79', left, SHIELD_Y + 3, shieldWidth, 4);
  rect(ctx, '#aaffd3', left, SHIELD_Y - 4, shieldWidth, 7);
  rect(ctx, '#ecfff0', left + 5, SHIELD_Y - 4, shieldWidth - 10, 2);
  for (let x = left + 5; x < left + shieldWidth - 4; x += 8) rect(ctx, '#67bc93', x, SHIELD_Y + 2, 3, 2);
  rect(ctx, '#eaffed', left + shieldWidth / 2 - 3, SHIELD_Y - 8, 6, 3);

  for (const fx of effects) {
    const age = runTime - fx.born;
    if (age >= .7 || age < 0) continue;
    const ink = fx.kind === 'breach' || fx.kind === 'false-positive' ? '#ffa7b5' : fx.kind === 'pass' ? '#a8ffdb' : '#ffe5a0';
    const captions: Record<GameEvent['kind'], string> = {
      block: `+${fx.points ?? 0}`, pass: `+${fx.points ?? 0}`, 'false-positive': '−1', breach: 'BREACH',
      wide: 'WIDE', slow: 'THROTTLE', patch: 'PATCH',
    };
    ctx.globalAlpha = Math.min(1, (0.7 - age) * 2.5);
    ctx.textAlign = 'center';
    text(ctx, captions[fx.kind], fx.x, fx.y - 14 - (reduced ? 0 : age * 26), ink, 15);
    if (!reduced && fx.kind !== 'pass') {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        rect(ctx, ink, fx.x + Math.cos(angle) * (12 + age * 35), fx.y + Math.sin(angle) * (8 + age * 24), 2, 2);
      }
    }
  }
  ctx.restore();
}
