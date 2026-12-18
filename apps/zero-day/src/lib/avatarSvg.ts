import { createAvatar } from '@dicebear/core';
import { avataaars } from '@dicebear/collection';
import type { Equip } from '@/lib/characters';
import { ARCHETYPES, BACKDROPS, type Archetype } from '@/lib/avatarArchetypes';

// Shared 280×280 canvas: x=140 is the centerline, eyes sit at y=112, shoulders start at y=200.

const hex = (c: string) => c.replace('#', '');

const BEARDS: Record<string, string> = {
  stubble: 'beardLight',
  full: 'beardMedium',
  majestic: 'beardMajestic',
  fancy: 'moustacheFancy',
  walrus: 'moustacheMagnum',
};

const HAIR_TOPS: Record<string, string> = {
  short: 'shortFlat',
  buzz: 'theCaesar',
  sidepart: 'theCaesarAndSidePart',
  receding: 'sides',
  professor: 'sides',
  round: 'shortRound',
  wavy: 'shortWaved',
  curly: 'shortCurly',
  shaggy: 'shaggy',
  mullet: 'shaggyMullet',
  frizzle: 'frizzle',
  bob: 'bob',
  blunt: 'miaWallace',
  shoulder: 'longButNotTooLong',
  long: 'straight01',
  sleek: 'straight02',
  strand: 'straightAndStrand',
  waves: 'curvy',
  curls: 'curly',
  afro: 'fro',
  afroband: 'froBand',
  bun: 'bun',
  locs: 'dreads',
  dread: 'dreads01',
  flowers: 'frida',
  shavedsides: 'shavedSides',
  bighair: 'bigHair',
  dreads2: 'dreads02',
};

// Free-standing head coverings: drawn instead of any hair, in the outfit tint, below the eyewear.
const COVERING_TOPS: Record<string, string> = {
  hijab: 'hijab',
  turban: 'turban',
};

// Winter hats use the outfit tint and keep hair below the rim.
const WINTER_TOPS: Record<string, string> = {
  winterhat1: 'winterHat1',
  winterhat2: 'winterHat02',
  winterhat3: 'winterHat03',
  winterhat4: 'winterHat04',
};

const ACCESSORIES: Record<string, string> = {
  glasses: 'prescription02',
  shades: 'sunglasses',
  eyepatch: 'eyepatch',
  roundspecs: 'round',
  wayfarers: 'wayfarers',
  retro: 'kurt',
};

const CLOTHING: Record<string, string> = {
  hoodie: 'hoodie',
  scoop: 'shirtScoopNeck',
  vneck: 'shirtVNeck',
  overall: 'overall',
  blazer: 'blazerAndShirt',
  tshirt: 'shirtCrewNeck',
  pockettee: 'shirtCrewNeck',
  flannel: 'collarAndSweater',
  labcoat: 'blazerAndSweater',
  skulltee: 'shirtCrewNeck',
  turtleneck: 'shirtCrewNeck',
  vest: 'shirtCrewNeck',
  suit: 'blazerAndShirt',
  blazersweater: 'blazerAndSweater',
  collarsweater: 'collarAndSweater',
  graphictee: 'graphicShirt',
  crewneck: 'shirtCrewNeck',
};

// Outfits whose base garment is a fixed light shirt so the tinted layer on top reads as the main piece.
const LIGHT_UNDERSHIRT = new Set(['labcoat', 'vest']);

const TORSO = 'M40 280C40 236 70 206 108 200L140 236L172 200C210 206 240 236 240 280Z';

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const MIRROR = 'matrix(-1 0 0 1 280 0)';
const both = (shape: string) => `${shape}<g transform="${MIRROR}">${shape}</g>`;

function hairOverlay(style: string, color: string): string {
  if (style === 'widow') {
    return `<path d="M86 100C80 52 104 30 140 30C176 30 200 52 194 100L188 100C187 84 184 72 174 66C162 62 150 68 140 88C130 68 118 62 106 66C96 72 93 84 92 100Z" fill="${color}"/><path d="M140 86C134 74 126 68 116 68" stroke="#00000022" stroke-width="2" fill="none"/>`;
  }
  if (style === 'professor') {
    return both(`<path d="M94 72C84 58 64 62 64 76C50 78 50 94 60 98C48 104 54 120 66 118C62 130 78 134 86 124C90 132 100 128 96 116Z" fill="${color}"/><path d="M68 84C76 82 84 86 90 90M64 106C72 104 80 106 90 110M76 120C80 116 86 114 92 114" stroke="#00000026" stroke-width="2" fill="none" stroke-linecap="round"/>`);
  }
  if (style !== 'mohawk') return '';
  return `<path d="M124 64C122 44 126 26 132 12L138 24L142 6L148 22L156 10C160 30 160 48 156 64C146 58 134 58 124 64Z" fill="${color}" stroke="#00000022" stroke-width="2"/>`;
}

const LINE = 'fill="none" stroke="#3b1f12" stroke-linecap="round"';

function ageOverlay(age: number): string {
  if (age <= 0) return '';
  const o = (0.14 + age * 0.05).toFixed(2);
  let s = '';
  s += both(`<path d="M96 112L89 109M96 116L88 117" ${LINE} stroke-width="1.8"/>`);
  if (age >= 2) {
    s += `<path d="M120 80C132 76 148 76 160 80" ${LINE} stroke-width="2"/>`;
    s += both(`<path d="M96 119L90 124M106 122C112 125 118 125 122 122" ${LINE} stroke-width="1.6"/>`);
  }
  if (age >= 3) {
    s += `<path d="M116 72C130 68 150 68 164 72" ${LINE} stroke-width="2"/>`;
    s += both(`<path d="M124 130C116 136 114 144 117 152" ${LINE} stroke-width="2"/>`);
  }
  if (age >= 4) {
    s += `<path d="M124 88C134 86 146 86 156 88" ${LINE} stroke-width="1.6"/>`;
    s += both(`<path d="M116 158C114 164 116 170 120 174" ${LINE} stroke-width="1.8"/><circle cx="104" cy="76" r="2.4" fill="#3b1f12"/>`);
  }
  return `<g opacity="${o}">${s}</g>`;
}

function blushOverlay(makeup: string): string {
  return makeup === 'blush' || makeup === 'glam'
    ? both('<ellipse cx="104" cy="132" rx="11" ry="6" fill="#f43f5e" opacity="0.28"/>') : '';
}

function lashesOverlay(makeup: string, fem: boolean, eyeShape: string): string {
  const extra = makeup === 'lashes' || makeup === 'glam';
  if ((!fem && !extra) || ['closed', 'happy', 'hearts', 'xDizzy'].includes(eyeShape)) return '';
  const flick = extra ? 'M107.5 108.5L101 106.5' : '';
  const lashes = `<path d="M108 109L102.5 106M109.5 106.5L105 102M112 105L109.5 100.5${flick}" stroke="#1c1917" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
  if (eyeShape === 'wink') return lashes;
  if (eyeShape === 'winkWacky') return `<g transform="${MIRROR}">${lashes}</g>`;
  return both(lashes);
}

// Coordinates are in the eye group's own space (translated by 84, 90).
// Side 0 is the eye on the viewer's left, matching the wardrobe picker.
type Pupil = readonly [side: 0 | 1, x: number, y: number, irisRadius: number];
const EYE_CENTERS = [30, 82] as const;
const SIDE_EYE_CENTERS = [27, 85] as const;
const ALMOND_EYES = [[0, 30, 22, 6.7], [1, 82, 22, 6.7]] as const;
const PUPILS: Record<string, readonly Pupil[]> = {
  default: ALMOND_EYES,
  cry: ALMOND_EYES,
  wink: [ALMOND_EYES[0]],
  side: [[0, 32, 23, 6.2], [1, 90, 23, 6.2]],
  surprised: [[0, 30, 22, 6.8], [1, 82, 22, 6.8]],
  eyeRoll: [[0, 30, 14, 6.4], [1, 82, 14, 6.4]],
  winkWacky: [[1, 82, 22, 6.6]],
  squint: [[0, 30, 23, 6.2], [1, 82, 23, 6.2]],
};
export const hasVisibleIris = (eyeShape: string): boolean => Object.prototype.hasOwnProperty.call(PUPILS, eyeShape);
type EyeTint = string | readonly [string, string];

const NATURAL_IRIS = '#57351f';
const almond = (x: number) => `<path d="M${x - 13} 22C${x - 8} 11 ${x + 8} 10 ${x + 13} 22C${x + 8} 32 ${x - 8} 33 ${x - 13} 22Z"/>`;
// Redraw the source side-eye's hooked upper lid without its fused pupil.
const sideUpperLid = (x: number) => `M${x - 11} 22.5C${x - 7} 14 ${x + 8} 13 ${x + 13} 23`;
const sideAlmond = (x: number) => `<path d="${sideUpperLid(x)}C${x + 7} 30 ${x - 4} 32 ${x - 11} 22.5Z"/>`;

function coloredEyes(raw: string, shape: string, pupils: readonly Pupil[], tint: EyeTint = NATURAL_IRIS): string {
  const colors: readonly [string, string] = typeof tint === 'string' ? [tint, tint] : tint;
  const sideEye = shape === 'side';
  // The wide, rolling, wacky and squinting eyes already have a separate white.
  const sclera = sideEye ? SIDE_EYE_CENTERS.map(sideAlmond).join('')
    : shape === 'default' || shape === 'cry' || shape === 'wink'
      ? pupils.map(([side]) => almond(EYE_CENTERS[side])).join('')
      : svgChildren(raw)[0]?.tag.replace(' fill="#fff"', '');
  if (!sclera) return raw;

  const irises = pupils.map(([side, x, y, r]) => `<g class="zd-iris"><circle cx="${x}" cy="${y}" r="${r}" fill="${colors[side]}" stroke="#15131b" stroke-width="0.85"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#0b0f14"/><circle cx="${x - 1.6}" cy="${y - 1.85}" r="1.25" fill="#fff" opacity="0.94"/></g>`).join('');
  const upperLid = sideEye
    ? `<path d="${SIDE_EYE_CENTERS.map(sideUpperLid).join('')}" stroke="#322019" stroke-opacity=".65" stroke-width="2.2" stroke-linecap="round"/>`
    : '';
  return `<g class="zd-sclera" fill="#f8fafc" stroke="#322019" stroke-opacity=".42" stroke-width="1.2" stroke-linejoin="round">${sclera}</g>`
    + `<defs><clipPath id="iris-shape">${sclera}</clipPath></defs><g clip-path="url(#iris-shape)">${irises}</g>`
    + upperLid;
}

// Keep the already-closed half of a wink out of the blink animation.
function splitWink(raw: string, shape: string) {
  if (shape === 'wink') {
    const group = svgChildren(raw)[0];
    if (group) {
      const [open, lid] = svgChildren(group.inner);
      if (open && lid) return { open: group.tag + open.tag + '</g>', lid: group.tag + lid.tag + '</g>' };
    }
  } else if (shape === 'winkWacky') {
    const [white, open, lid] = svgChildren(raw);
    if (white && open && lid) return { open: white.tag + open.tag, lid: lid.tag };
  }
  return { open: raw, lid: '' };
}

function blinkLids(shape: string, pupils: readonly Pupil[]): string {
  const centers = shape === 'side' ? SIDE_EYE_CENTERS : EYE_CENTERS;
  const paths = pupils.map(([side]) => `M${centers[side] - 12} 22q12 9 24 0`).join('');
  return `<path d="${paths}" stroke="#000" stroke-opacity=".6" stroke-width="2.8" stroke-linecap="round"/>`;
}

function faceMarkOverlay(mark: string | undefined, skin: string): string {
  switch (mark) {
    case 'beautymark':
      return '<circle cx="169" cy="141" r="2.3" fill="#38241f" stroke="#e9b38e" stroke-width=".45"/>';
    case 'cheekstripe':
      return '<path d="M96 128q8 5 18 4" fill="none" stroke="#53647a" stroke-width="3.4" stroke-linecap="round" opacity=".8"/>';
    case 'scar':
      return '<path d="M172 124l-5 9 2 3-6 10" fill="none" stroke="#4b1927" stroke-opacity="0.72" stroke-width="3.5" stroke-linecap="round"/><path d="M173 125l-5 8 2 3-6 10" fill="none" stroke="#f9a8a0" stroke-opacity="0.72" stroke-width="1.35" stroke-linecap="round"/>';
    case 'freckles':
      // A low-key two-tone speckle that remains legible on dark skin.
      return `<g fill="#4a271c" stroke="${skin === '#3f2417' || skin === '#5b3420' ? '#e5a078' : '#f8c892'}" stroke-width="0.6" opacity="0.85">${both('<circle cx="101" cy="129" r="1.9"/><circle cx="108" cy="131" r="1.6"/><circle cx="116" cy="127" r="1.5"/><circle cx="112" cy="137" r="1.3"/><circle cx="103" cy="136" r="1.25"/>')}<circle cx="136" cy="123" r="1.1"/><circle cx="142" cy="125" r="1.2"/></g>`;
    case 'facepaint':
      return both('<path d="M94 124q12 4 25 3l-2 5q-11 0-22-4Z" fill="#182235"/><path d="M97 132q10 3 19 3l-2 3q-10 0-16-3Z" fill="#0e7490"/>');
    case 'cybertattoo':
      return '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M184 121l-5 8h-12l-7 9h-5m25-6-4 9-7 5" stroke="#261a3c" stroke-width="4.3"/><path d="M184 121l-5 8h-12l-7 9h-5m25-6-4 9-7 5" stroke="#5eead4" stroke-width="1.4"/></g><circle cx="155" cy="138" r="2.2" fill="#99f6e4" stroke="#261a3c" stroke-width="1.2"/>';
    default:
      return '';
  }
}

function earringsOverlay(earrings: string): string {
  switch (earrings) {
    case 'studs':
      return both(`<circle cx="85" cy="134" r="3.6" fill="#fde68a" stroke="#b45309" stroke-width="1.2"/>`);
    case 'hoops':
      return both(`<circle cx="84" cy="142" r="7.5" fill="none" stroke="#eab308" stroke-width="2.6"/>`);
    case 'pearls':
      return both(`<path d="M85 132V137" stroke="#d4d4d8" stroke-width="1.6"/><circle cx="85" cy="141" r="4.6" fill="#fafaf9" stroke="#a8a29e" stroke-width="1"/>`);
    default:
      return '';
  }
}

// Traced from the avataaars body: the garment meets the shoulders without
// extending past the silhouette. New tailoring is painted below the hair.
const JACKET = 'M40 280v-9a72 72 0 0 1 72-72h4v-8q24 12 48 0v8h4a72 72 0 0 1 72 72v9Z';
const SHOULDER_SEAMS = '<path d="M74 280q0-30 14-50m104 0q14 20 14 50" fill="none" stroke="#000" stroke-opacity=".24" stroke-width="2"/>';
const NEW_OUTFITS = new Set(['circuithoodie', 'trenchcoat', 'bomber', 'fieldlabcoat', 'tracksuit', 'kimono', 'armoredvest', 'ribbedneck', 'pinstripesuit', 'leatherjacket']);

function fabricPattern(pattern: string | undefined, fabric: string): string {
  if (!fabric || !pattern || pattern === 'none') return '';
  let print = '';
  if (pattern === 'stripes') {
    print = '<path d="M1 0v22m3-22v22" stroke="#fff" stroke-opacity=".27" stroke-width="1"/>';
  } else if (pattern === 'microdots') {
    print = '<circle cx="3" cy="4" r="1" fill="#fff" opacity=".32"/><circle cx="9" cy="12" r="1" fill="#fff" opacity=".32"/>';
  } else if (pattern === 'chevrons') {
    print = '<path d="m-1 0 7 6 7-6m-14 8 7 6 7-6m-14 8 7 6 7-6" fill="none" stroke="#030712" stroke-opacity=".2" stroke-width="1.2"/>';
  } else if (pattern === 'camo') {
    print = '<path d="M0 4h8l6 5-6 7H0Zm24 20-6-4 3-8 9-2 8 6v8Z" fill="#030712" opacity=".23"/><path d="m22 0 3 6-7 6-8-3 3-9ZM0 18l9-2 8 8H0Zm38-14-6 3-3-7h9Z" fill="#fff" opacity=".19"/>';
  } else if (pattern === 'glitch') {
    print = '<path d="M0 3h19v3H0Zm24 10h14v2H24ZM10 19h23v2H10Z" fill="#86f7df" opacity=".48"/><path d="M4 5h19v2H4Zm22 10h12v2H26ZM8 21h19v1H8Z" fill="#fb7185" opacity=".45"/><path d="M1 11h11m12-2h10" stroke="#0f172a" opacity=".4"/>';
  } else return '';
  const [width, height] = pattern === 'stripes' ? [12, 22] : pattern === 'microdots' || pattern === 'chevrons' ? [12, 16] : [38, 24];
  return `<defs><clipPath id="fabric">${fabric}</clipPath><pattern id="fabric-print" width="${width}" height="${height}" patternUnits="userSpaceOnUse">${print}</pattern></defs><path d="M32 180H248V280H32Z" fill="url(#fabric-print)" clip-path="url(#fabric)"/>`;
}

function tailoredOutfit(outfit: string, tint: string, pattern: string | undefined): string {
  const base = outfit === 'fieldlabcoat' ? '#e2e8ef' : tint;
  const silhouette = `<path d="${JACKET}" fill="${base}"/>`;
  const zip = (y: number, x = 140) => `<path d="M${x} ${y}v${280 - y}" stroke="#111827" stroke-width="6"/><path d="M${x} ${y}v${280 - y}" stroke="#cbd5e1" stroke-opacity=".65" stroke-width="2" stroke-dasharray="1 2"/><rect x="${x - 3}" y="${y + 3}" width="6" height="9" rx="2" fill="#cbd5e1" stroke="#475569" stroke-width="1.3"/>`;
  const pocket = (x: number, y: number, w: number) => `<path d="M${x} ${y}h${w}l-1 13-5 3h-${w - 12}l-5-3Z" fill="#0f172a" fill-opacity=".19" stroke="#0f172a" stroke-opacity=".32" stroke-width="1.4"/><path d="M${x} ${y + 3}h${w}" stroke="#fff" stroke-opacity=".28"/>`;
  const button = (x: number, y: number, fill = '#dbc6aa') => `<circle cx="${x}" cy="${y}" r="3" fill="${fill}" stroke="#111827" stroke-opacity=".5"/><path d="M${x - 1} ${y}h2" stroke="#111827" stroke-opacity=".6"/>`;
  const collar = (fill: string) => `<path d="M113 194q27 10 54 0l6 13q-33 12-66 0Z" fill="${fill}" stroke="#0f172a" stroke-opacity=".32" stroke-width="1.5"/>`;
  const lapel = (fill: string, w = 3) => both(`<path d="M115 194l-16 9-9 24 14 2-6 10 39 36-16-48Z" fill="${fill}" stroke="#0f172a" stroke-opacity=".28" stroke-width="${w / 2}" stroke-linejoin="round"/><path d="m115 200-13 22h7m-6 16 24 26" fill="none" stroke="#fff" stroke-opacity=".19" stroke-width="1.4"/>`);
  let details = '';
  switch (outfit) {
    case 'circuithoodie':
      details = `<path d="M116 185q-33 7-35 22 17 26 59 26t59-26q-2-15-35-22v15q-6 15-24 15t-24-15Z" fill="${tint}" stroke="#141a24" stroke-opacity=".7" stroke-width="2"/><path d="M90 204q18 23 50 23t50-23" fill="none" stroke="#94a3b8" stroke-opacity=".55" stroke-width="1.6"/>
        ${both('<path d="M113 225v33" stroke="#cbd5e1" stroke-width="2.5" stroke-linecap="round"/><path d="M83 253h13l10-11h13m-43 26h25l9-9h16m-28 15h18l7-7h12" fill="none" stroke="#6ee7b7" stroke-width="1.8" stroke-linecap="round"/><circle cx="83" cy="253" r="2.5" fill="#a7f3d0"/><circle cx="76" cy="268" r="2" fill="#a7f3d0"/>')}<rect x="134" y="243" width="12" height="13" rx="2" fill="#064e3b" stroke="#a7f3d0" stroke-width="1.5"/><path d="M137 249h6m-3-3v6" stroke="#6ee7b7"/>`;
      break;
    case 'trenchcoat':
      details = `<path d="M113 195q27 13 54 0l-27 56Z" fill="#252a35"/>${lapel(tint)}<path d="M55 247h170v9H55Z" fill="#161b25" opacity=".33"/><path d="M145 245h17v13h-17Z" fill="none" stroke="#ddc5a1" stroke-width="2.5"/>${[235, 265, 275].map((y) => button(126, y) + button(156, y)).join('')}<path d="m61 238 22-18m114 0 22 18" stroke="#111827" stroke-opacity=".44" stroke-width="3"/>`;
      break;
    case 'bomber':
      details = `<path d="M115 194q25 13 50 0l-4 21q-21 8-42 0Z" fill="#182238"/>${collar('#223042')}${zip(215)}${both('<path d="m96 246 20 6-2 4-20-6Z" fill="#0f172a" opacity=".55"/><path d="m96 246 20 6" stroke="#a5b4c8" stroke-opacity=".75" stroke-width="1.4"/>')}<path d="m183 226 19 2-5 8-5 2-5-3Z" fill="#c98542" stroke="#f5cb91" stroke-width="1.2"/><path d="M42 275h196" stroke="#111827" stroke-opacity=".48" stroke-width="5"/>`;
      break;
    case 'fieldlabcoat':
      details = `<path d="M113 195q27 13 54 0l-13 85h-28Z" fill="${tint}"/>${lapel('#f3f6fa', 2)}<path d="M149 259v21" stroke="#8697ad" stroke-width="2"/>${pocket(180, 236, 24)}<path d="M189 244v-13m6 13v-11" stroke="${tint}" stroke-width="2.5" stroke-linecap="round"/>${button(150, 265, '#f8fafc')}${button(150, 275, '#f8fafc')}`;
      break;
    case 'tracksuit':
      details = `${both('<path d="M109 201q-42 6-61 43m64-38q-42 8-62 45" fill="none" stroke="#f1f5f9" stroke-width="2.5" opacity=".83"/><path d="m82 249 23 7" stroke="#0f172a" stroke-width="3" opacity=".6"/>')}${collar(tint)}${zip(205)}<path d="m177 224 7-5-2 5h6l-9 6 2-6Z" fill="#eff6ff"/>`;
      break;
    case 'kimono':
      details = `<path d="M114 193q26 12 52 0l-26 57Z" fill="#191d33"/><path d="M119 193q25 41 74 87h-17q-36-25-67-82Z" fill="#b58a54"/><path d="M162 192l11 6q-25 46-71 82H84q52-42 78-88Z" fill="#ebbe87"/><path d="M168 198q-30 47-79 82" fill="none" stroke="#815435" stroke-width="1.4"/><path d="M50 271q90-9 180 0l4 9H46Z" fill="#272338"/><path d="M50 271q90-9 180 0" fill="none" stroke="#dfb580" stroke-width="1.5"/>`;
      break;
    case 'armoredvest':
      details = `<path d="M105 201 83 225l-4 55h122l-4-55-22-24-17 25h-36Z" fill="#0e1520" stroke="#47576c" stroke-width="2"/><path d="M101 231h78l12 12-4 23-19 8h-56l-19-8-4-23Z" fill="${tint}" stroke="#9caabb" stroke-width="2.6"/><path d="M106 236h68l9 9-3 17-15 6h-50l-15-6-3-17Z" fill="none" stroke="#0f172a" stroke-opacity=".7" stroke-width="2"/><path d="M132 251h16m-14 5h12" stroke="#67e8f9" stroke-width="2.3" stroke-linecap="round"/>${both('<path d="m94 220 9-13 14 9-11 13Z" fill="#65788a" stroke="#0f172a" stroke-width="2"/><path d="M55 245l20-8m-23 15 20-8" stroke="#111827" stroke-width="3" opacity=".6"/>')}`;
      break;
    case 'ribbedneck':
      details = `${collar(tint)}<path d="m115 200-2 8m8-6-1 8m7-7v9m7-8v9m7-9v9m7-9v9m7-10 1 9m6-11 2 9" stroke="#0f172a" stroke-opacity=".38" stroke-width="1.8" stroke-linecap="round"/><path d="M107 216q33 12 66 0" fill="none" stroke="#f8fafc" stroke-opacity=".25" stroke-width="1.6"/>`;
      break;
    case 'pinstripesuit':
      details = `<path d="M114 193q26 15 52 0l-11 49h-30Z" fill="#e2e8f0"/><path d="m115 195 24 11-13 13Zm50 0-24 11 13 13Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.1"/><path d="M135 208h10l3 5-5 5 5 26-8 8-8-8 5-26-5-5Z" fill="#be516a"/><path d="M137 225l7 3m-8 5 9 4m-10 5 10 4" stroke="#fecdd3" stroke-opacity=".6" stroke-width="1.5"/><path d="m115 224 25 27 25-27-4 56h-42Z" fill="#1e293b"/>${lapel(tint)}<path d="M62 275q3-28 10-45m0 45q3-30 12-50m134 50q-3-28-10-45m0 45q-3-30-12-50" fill="none" stroke="#e2e8f0" stroke-opacity=".28" stroke-width="1.5"/><path d="m181 246 8-7 10 6Z" fill="#fda4af"/><path d="m179 248 21-1" stroke="#0f172a" stroke-width="3"/>${button(140, 269)}`;
      break;
    case 'leatherjacket':
      details = `<path d="M113 195q27 13 54 0l-20 66h-17Z" fill="#22242c"/>${lapel(tint)}<path d="M47 261q4-23 29-40m128 0q25 17 29 40" fill="none" stroke="#d5e0ee" stroke-opacity=".35" stroke-width="2.5"/><path d="m136 238 19 42m25-36 25-7m-111 14-17-6" stroke="#161822" stroke-width="5"/><path d="m136 238 19 42m25-36 25-7m-111 14-17-6" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="1.5 2"/>${button(109, 217, '#d1d5db')}${button(168, 229, '#d1d5db')}${button(141, 246, '#d1d5db')}`;
      break;
  }
  return silhouette + fabricPattern(pattern, silhouette) + SHOULDER_SEAMS + details;
}

function legacyFabric(clothes: string, tint: string): string {
  // Only the tinted cloth, not the skin, trim, buttons or shirt graphic.
  const fill = `fill="${tint}"`;
  const paths = (clothes.match(/<path [^>]+\/>/g) ?? []).filter((path) => path.includes(fill));
  return paths.map((path) => path.replace('<path ', '<path transform="translate(8 170)" ')).join('');
}

function outfitOverlay(outfit: string, tint: string, pattern: string | undefined): string {
  if (outfit === 'pockettee') {
    return '<path d="M177 229h24v17l-12 8-12-8Z" fill="#020617" opacity=".23"/><path d="M177 229h24" stroke="#fff" stroke-opacity=".32" stroke-width="2"/>';
  }
  if (outfit === 'tshirt') {
    return `<text x="140" y="262" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-weight="700" font-size="20" fill="#ffffff" opacity="0.92">sudo</text>`;
  }
  if (outfit === 'flannel') {
    const lines = [60, 90, 120, 160, 190, 220].map((x) => `<path d="M${x} 196V280" stroke="#00000040" stroke-width="7"/>`).join('')
      + [226, 252].map((y) => `<path d="M30 ${y}H250" stroke="#00000033" stroke-width="7"/>`).join('')
      + [75, 105, 175, 205].map((x) => `<path d="M${x} 196V280" stroke="#ffffff26" stroke-width="2"/>`).join('');
    return `<defs><clipPath id="torso"><path d="${TORSO}"/></clipPath></defs><g clip-path="url(#torso)">${lines}</g>`;
  }
  if (outfit === 'skulltee') {
    return `<g transform="translate(180 232)" fill="#f8fafc"><path d="M-15 -6H15L12 -9H6L4 -18H-4L-6 -9H-12Z"/><path d="M-9 -4H9V6C9 12 4 15 0 15C-4 15 -9 12 -9 6Z"/><circle cx="-4" cy="3" r="2.6" fill="#0f172a"/><circle cx="4" cy="3" r="2.6" fill="#0f172a"/><path d="M-3 11H3" stroke="#0f172a" stroke-width="1.6"/></g>`;
  }
  if (outfit === 'turtleneck') {
    return `<path d="M108 204C108 186 122 180 140 180C158 180 172 186 172 204C172 216 158 222 140 222C122 222 108 216 108 204Z" fill="${tint}"/><path d="M112 196C126 202 154 202 168 196M110 206C126 212 154 212 170 206" stroke="#00000030" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  }
  if (outfit === 'suit') {
    return `<path d="M133 206H147L150 216L145 254L140 262L135 254L130 216Z" fill="#b91c1c"/><path d="M133 206H147L145 216H135Z" fill="#7f1d1d"/><path d="M137 228L143 234M136 244L144 250" stroke="#ffffff30" stroke-width="2"/>`;
  }
  if (outfit === 'vest') {
    const panel = 'M68 280C68 252 78 222 106 206C112 214 122 226 136 236V280Z';
    const panels = both(`<path d="${panel}" fill="${tint}"/><path d="M78 236H134M72 256H134" stroke="#00000026" stroke-width="2.5"/>`);
    const print = fabricPattern(pattern, `<path d="${panel}"/><path d="${panel}" transform="${MIRROR}"/>`);
    return `<defs><clipPath id="vest"><path d="${TORSO}"/></clipPath></defs><g clip-path="url(#vest)">${panels}${print}<path d="M140 238V280" stroke="#00000040" stroke-width="3"/></g>`;
  }
  if (outfit === 'labcoat') {
    return `<rect x="186" y="238" width="22" height="16" rx="3" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><path d="M192 236V246M198 236V246" stroke="${tint}" stroke-width="3" stroke-linecap="round"/>`;
  }
  return '';
}

function pinOverlay(face: Archetype): string {
  const text = escapeText(face.pin);
  const fontSize = face.pin.length > 3 ? 7 : 9;
  return `<g transform="translate(86 246)"><circle r="14" fill="${face.pinColor}" stroke="#ffffff" stroke-width="2.5"/><text y="${fontSize / 3}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-weight="700" font-size="${fontSize}" fill="#ffffff">${text}</text></g>`;
}

function headgearOverlay(head: string): string {
  switch (head) {
    case 'beanie':
      return `<g transform="translate(7 0)"><circle cx="133" cy="20" r="20" fill="#e9c27a"/><path d="M67 78a66 66 0 1 1 132 0v5H67v-5Z" fill="#d29b35"/><path d="M100 24C94 40 92 58 92 76M133 14V76M166 24C172 40 174 58 174 76" stroke="#00000018" stroke-width="5" fill="none"/><path d="M64 69.77a7.05 7.05 0 0 1 3.05-5.96c7.8-5.18 30.42-17.8 66.02-17.8 35.6 0 58.14 12.62 65.9 17.81a7.04 7.04 0 0 1 3.03 5.95v30.2c0 3.3-3.9 5.38-6.78 3.75C184.84 97.83 163.1 88 133.8 88a133.57 133.57 0 0 0-63.17 15.98c-2.85 1.56-6.63-.5-6.63-3.75V69.77Z" fill="#000" fill-opacity=".12"/><path d="M64 67.77a7.05 7.05 0 0 1 3.05-5.96c7.8-5.18 30.42-17.8 66.02-17.8 35.6 0 58.14 12.62 65.9 17.81a7.04 7.04 0 0 1 3.03 5.95v30.2c0 3.3-3.9 5.38-6.78 3.75C184.84 95.83 163.1 86 133.8 86a133.57 133.57 0 0 0-63.17 15.98c-2.85 1.56-6.63-.5-6.63-3.75V67.77Z" fill="#b8821f"/><path d="M80 66V96M100 54V90M120 50V87M140 49V86M160 50V87M180 54V90M200 66V96" stroke="#00000020" stroke-width="3"/></g>`;
    case 'cap':
      return `<path d="M76 90C76 44 104 20 140 20C176 20 204 44 204 90Z" fill="#187a6f"/><path d="M140 20V90M110 28C100 46 97 68 98 90M170 28C180 46 183 68 182 90" stroke="#00000026" stroke-width="3" fill="none"/><circle cx="140" cy="22" r="6" fill="#0f5a52"/><path d="M68 90C100 80 180 80 212 90C216 98 212 106 204 108C176 99 104 99 76 108C68 106 64 98 68 90Z" fill="#0f5a52"/><path d="M80 92C110 86 170 86 200 92" stroke="#ffffff22" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    case 'bandana':
      return `<path d="M80 54C110 40 170 40 200 54L202 78C170 66 110 66 78 78Z" fill="#b64949"/><circle cx="108" cy="62" r="3" fill="#ffffff99"/><circle cx="140" cy="56" r="3" fill="#ffffff99"/><circle cx="172" cy="62" r="3" fill="#ffffff99"/><path d="M200 60L226 50L220 70L232 86L204 74Z" fill="#9b3a3a"/>`;
    case 'vr':
      return `<path d="M76 108H90M190 108H204" stroke="#1f2937" stroke-width="8"/><rect x="86" y="88" width="108" height="44" rx="16" fill="#252f3d"/><rect x="94" y="96" width="92" height="28" rx="10" fill="#0f172a" stroke="#6ee7d2" stroke-width="2.5"/><path d="M104 104H124" stroke="#6ee7d2" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`;
    case 'headphones':
      return `<path d="M76 110C70 46 102 14 140 14C178 14 210 46 204 110" fill="none" stroke="#2b2f36" stroke-width="10" stroke-linecap="round"/><rect x="60" y="92" width="26" height="46" rx="12" fill="#e7b34a" stroke="#2b2f36" stroke-width="4"/><rect x="194" y="92" width="26" height="46" rx="12" fill="#e7b34a" stroke="#2b2f36" stroke-width="4"/>`;
    case 'crown':
      return `<path d="M100 44L94 6L118 26L140 0L162 26L186 6L180 44Z" fill="#f0c54d" stroke="#a8741a" stroke-width="3" stroke-linejoin="round"/><rect x="98" y="38" width="84" height="12" rx="4" fill="#e0a62d" stroke="#a8741a" stroke-width="3"/><circle cx="140" cy="44" r="4" fill="#d64545"/><circle cx="118" cy="44" r="3" fill="#2f9e75"/><circle cx="162" cy="44" r="3" fill="#3b6ea5"/>`;
    case 'catears':
      return `<path d="M88 62C100 40 180 40 192 62" stroke="#1f2937" stroke-width="6" fill="none" stroke-linecap="round"/>${both('<path d="M92 54L96 14L126 40Z" fill="#1f2937" stroke-linejoin="round"/><path d="M99 44L101 26L116 39Z" fill="#f9a8d4"/>')}`;
    case 'hardhat':
      return `<path d="M78 98C78 50 106 26 140 26C174 26 202 50 202 98Z" fill="#facc15"/><path d="M131 27C137 26 143 26 149 27L152 98H128Z" fill="#eab308"/><path d="M100 40C94 54 92 72 92 96" stroke="#ffffff55" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M62 94H218C224 96 224 104 218 108H62C56 104 56 96 62 94Z" fill="#ca8a04"/><rect x="158" y="58" width="30" height="14" rx="3" fill="#0f172a"/><text x="173" y="68.5" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-weight="700" font-size="9" fill="#facc15">PROD</text>`;
    case 'propeller':
      return `<path d="M80 94C80 48 106 26 140 26C174 26 200 48 200 94Z" fill="#ef4444"/><path d="M140 26C126 28 118 56 118 94H162C162 56 154 28 140 26Z" fill="#facc15"/><path d="M140 26C134 34 132 60 132 94H148C148 60 146 34 140 26Z" fill="#3b82f6"/><path d="M76 90C110 82 170 82 204 90C206 98 202 102 196 102C170 95 110 95 84 102C78 102 74 98 76 90Z" fill="#2563eb"/><rect x="137.5" y="12" width="5" height="16" rx="2" fill="#64748b"/><ellipse cx="122" cy="12" rx="18" ry="4.5" fill="#22c55e"/><ellipse cx="158" cy="12" rx="18" ry="4.5" fill="#ef4444"/><circle cx="140" cy="12" r="5" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>`;
    case 'fedora':
      return `<path d="M46 88C58 74 102 72 140 72C178 72 222 74 234 88C230 100 200 96 140 94C80 96 50 100 46 88Z" fill="#3a3330"/><path d="M88 82C86 54 92 30 104 24C118 18 128 32 140 28C152 32 162 18 176 24C188 30 194 54 192 82Z" fill="#4a413c"/><path d="M89 68C122 64 158 64 191 68L192 82C158 78 122 78 88 82Z" fill="#1c1917"/><path d="M140 30V56" stroke="#00000030" stroke-width="3" stroke-linecap="round"/><path d="M58 88C90 82 190 82 222 88" stroke="#ffffff1a" stroke-width="2" fill="none"/>`;
    case 'wizard':
      return `<path d="M90 88C104 62 122 32 150 4C156 0 162 4 158 10C152 34 166 62 190 88Z" fill="#1e3a8a"/><path d="M52 92C64 78 216 78 228 92C218 104 62 104 52 92Z" fill="#1d4ed8"/><path d="M96 80C124 74 156 74 184 80" stroke="#fde68a" stroke-width="4" fill="none"/><path d="M132 46L135 53L142 54L137 59L138 66L132 62L126 66L127 59L122 54L129 53Z" fill="#fde68a"/><circle cx="156" cy="34" r="3" fill="#fde68a"/><circle cx="162" cy="62" r="2.5" fill="#fde68a"/>`;
    case 'tinfoil':
      // Broad cap with a crimped rolled rim, rather than a cone that narrows
      // above the temples and lets the scalp show through at the sides.
      return `<path d="M77 91 89 65l15-18 25-18 15-19 9 23 25 15 16 21 9 22q-63 17-126 0Z" fill="#d5dce5" stroke="#5d6673" stroke-width="2.3" stroke-linejoin="round"/><path d="m144 10-10 34-28 15-12 33-17-1 12-26 15-18 25-18Z" fill="#a2adbd"/><path d="m144 10 9 23 25 15 16 21 9 22-24 5-7-28-18-11-3-15-17 2Z" fill="#9da8b7"/><path d="m93 76 16-11 13 1 11-20 18-4m-34 51 9-16 22-10 8 4 15-5m13 14 9-5" fill="none" stroke="#f8fafc" stroke-opacity=".88" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"/><path d="M77 86q27 3 39-2 23-5 47 0 19 5 38 1l5 8-7 7q-20 0-35-5-26-5-50 0-15 5-34 5l-7-6Z" fill="#adb9c8" stroke="#5d6673" stroke-width="2" stroke-linejoin="round"/><path d="m83 92 20-1 18-5q21-3 40 1l22 4 15 1" fill="none" stroke="#f8fafc" stroke-opacity=".82" stroke-width="1.7" stroke-linecap="round"/>`;
    case 'hackermask':
      return `<path d="M82 122C104 136 176 136 198 122L200 144C198 170 176 192 140 196C104 192 82 170 80 144Z" fill="#111827" stroke="#000" stroke-opacity="0.4" stroke-width="2"/><path d="M82 122C104 136 176 136 198 122" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round"/><path d="M80 126L60 116M200 126L220 116" stroke="#111827" stroke-width="5" stroke-linecap="round"/><text x="140" y="172" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-weight="700" font-size="22" fill="#22c55e">&gt;_</text><path d="M96 150H112M168 150H184M104 160H116M164 160H176" stroke="#22c55e55" stroke-width="2" stroke-linecap="round"/>`;
    case 'beret':
      return `<path d="M73 80Q68 48 110 29q44-22 87 5 31 18 21 41l-16 12H82Z" fill="#9f263c" stroke="#50172b" stroke-width="2.5"/><path d="M76 78q41-22 126-8l8 13q-66-9-132 9Z" fill="#5e1930"/><path d="M90 52q24-23 62-24" fill="none" stroke="#f295a3" stroke-width="2.6" stroke-opacity=".55" stroke-linecap="round"/><path d="m155 24 6-9" stroke="#671c33" stroke-width="4.5" stroke-linecap="round"/><path d="m185 54 7-5 7 5-7 9Z" fill="#fcdcb1"/>`;
    case 'buckethat':
      return `<path d="M89 70l9-38q4-11 42-11t42 11l9 38Z" fill="#a99c77" stroke="#575343" stroke-width="2.4"/><path d="M82 65q58-13 116 0l22 24q-6 7-28 9-52-15-104 0-22-2-28-9Z" fill="#c0af86" stroke="#575343" stroke-width="2.4"/><path d="M67 87q73-23 146 0m-139 3q66-18 132 0M101 42q35-9 78 0" fill="none" stroke="#575343" stroke-opacity=".55" stroke-width="1.5"/><rect x="126" y="46" width="28" height="12" rx="3" fill="#41483e"/><path d="m133 50 4 2-4 2m9 0h6" fill="none" stroke="#d7f0bc" stroke-width="1.5"/>`;
    case 'gogglecap':
      return `<path d="M77 88q0-67 63-67t63 67l-21 7-14-12h-56L98 95Z" fill="#594538" stroke="#2b2427" stroke-width="3"/><path d="M105 34q-11 21-11 48m46-59v54m35-43q11 21 11 48" fill="none" stroke="#e1bc93" stroke-opacity=".55" stroke-width="1.7" stroke-dasharray="3 3"/><path d="M78 70q62-20 124 0M127 68h26" fill="none" stroke="#201c23" stroke-width="8"/>${both('<path d="M93 60q13-7 31-4 9 2 9 12 0 13-12 17l-15 2q-15 0-16-13-1-8 3-14Z" fill="#d5a362" stroke="#2b2427" stroke-width="3"/><path d="M98 65q12-6 24-4 6 1 5 9-1 7-8 9l-12 2q-10 0-10-10Z" fill="#24485b"/><path d="m105 74 9-10m-3 13 10-11" stroke="#a5f3fc" stroke-opacity=".65" stroke-width="1.5"/>')}`;
    case 'cathedral':
      return `<path d="M83 69q57-29 114 0l-7 9q-50-23-100 0Z" fill="#252332" stroke="#ac8bc2" stroke-width="1.6"/>${both('<path d="M89 66 86 43l18 17 10-4 1-28 14 25" fill="#3a2f4d" stroke="#cf9fd8" stroke-width="2" stroke-linejoin="round"/>')}<path d="m128 59 12-29 12 29-12 13Z" fill="#534363" stroke="#e9b9f4" stroke-width="2"/><path d="m135 57 5-12 5 12-5 7Z" fill="#f4a8f4"/>`;
    case 'astralhorns':
      return both('<path d="M96 72Q68 65 68 39q0-15 10-27 4 23 14 29l15 5q13 6 10 17-2 12-21 9Z" fill="#48305f" stroke="#1c1830" stroke-width="3"/><path d="M79 26q3 27 18 29 13 5 11 11M73 43l9-2m-5 14 10-4m-2 12 10-7" fill="none" stroke="#d6a5ff" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/><path d="m93 61 5-6 6 3-2 7-6 2Z" fill="#79f5e1"/>');
    case 'satellite':
      return `<path d="M105 44q30-13 62 0l-3 10q-28-10-55 0Z" fill="#364663" stroke="#86a1ba" stroke-width="1.6"/><path d="m149 41 6-20m-17 1 15-1" fill="none" stroke="#8ea3bf" stroke-width="4"/><path d="M137 19q8 17 23 15 13-2 17-20Z" fill="#657e9a" stroke="#17253b" stroke-width="2"/><ellipse cx="157" cy="16" rx="20" ry="6" transform="rotate(-8 157 16)" fill="#b7cde0" stroke="#31485e" stroke-width="2"/><path d="m156 17 7-11" stroke="#17253b" stroke-width="2.3" stroke-linecap="round"/><circle cx="164" cy="5" r="3" fill="#69f1d8"/><path d="M167 47h8m-7 4h5" stroke="#69f1d8" stroke-width="1.6" stroke-linecap="round"/>`;
    case 'halo':
      return `<ellipse cx="140" cy="14" rx="54" ry="9" fill="none" stroke="#f5d76e" stroke-width="7" opacity="0.95"/><ellipse cx="140" cy="14" rx="54" ry="9" fill="none" stroke="#fff4c2" stroke-width="2"/>`;
    default:
      return '';
  }
}

function eyewearOverlay(eyes: string): string {
  if (eyes === 'clearframes') {
    return '<path d="M131 110q9-8 18 0M87 102l8 3m98-3-8 3" fill="none" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>'
      + both('<rect x="94" y="100" width="37" height="25" rx="8" fill="#ecfeff" fill-opacity=".14" stroke="#e2e8f0" stroke-width="3"/><path d="m99 108 7-4" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>');
  }
  if (eyes === 'monocle') {
    return `<circle cx="166" cy="112" r="16" fill="#bae6fd" fill-opacity="0.18" stroke="#d4a72c" stroke-width="3.5"/><path d="M180 120C190 140 186 170 198 200" stroke="#d4a72c" stroke-width="1.8" fill="none" stroke-dasharray="3 2"/>`;
  }
  if (eyes === 'pixel') {
    return `<path d="M88 100H192V108H184V116H176V124H152V116H144V108H136V116H128V124H104V116H96V108H88Z" fill="#0a0a0a"/><rect x="108" y="108" width="8" height="4" fill="#ffffff"/><rect x="156" y="108" width="8" height="4" fill="#ffffff"/>`;
  }
  if (eyes !== 'visor') return '';
  return `<path d="M80 98C110 90 170 90 200 98L198 124C170 118 110 118 82 124Z" fill="#14b8a6" opacity="0.72" stroke="#8ff4e2" stroke-width="2.5"/><path d="M92 104C120 98 160 98 188 104" stroke="#ffffff" stroke-width="2" opacity="0.6"/>`;
}

function heldOverlay(held: string, skin: string): string {
  const hand = `<ellipse cx="206" cy="264" rx="16" ry="13" fill="${skin}" stroke="#00000022" stroke-width="2"/>`;
  let item = '';
  switch (held) {
    case 'coffee':
      item = `<path d="M192 226H222L218 268H196Z" fill="#b86f43"/><rect x="190" y="220" width="34" height="8" rx="3" fill="#f2eee1"/><path d="M200 244H214" stroke="#f2eee1" stroke-width="3"/><path d="M202 214C198 208 206 206 202 200M212 214C208 208 216 206 212 200" stroke="#ffffff" stroke-width="2.5" fill="none" opacity="0.7"/>`;
      break;
    case 'energy':
      item = `<rect x="194" y="214" width="24" height="54" rx="5" fill="#22c55e"/><rect x="194" y="214" width="24" height="7" rx="3" fill="#cbd5e1"/><path d="M208 230L200 244H208L204 256L214 240H206Z" fill="#0f172a"/>`;
      break;
    case 'phone':
      item = `<g transform="rotate(10 206 240)"><rect x="192" y="212" width="28" height="50" rx="6" fill="#1f2937"/><rect x="195" y="217" width="22" height="38" rx="3" fill="#38bdf8"/></g>`;
      break;
    case 'rubberduck':
      item = `<ellipse cx="206" cy="248" rx="20" ry="14" fill="#facc15"/><circle cx="198" cy="230" r="11" fill="#facc15"/><circle cx="195" cy="227" r="2.2" fill="#111827"/><path d="M186 230L176 233L186 236Z" fill="#f97316"/>`;
      break;
    case 'wrench':
      item = `<path d="M206 266L222 210" stroke="#9ca3af" stroke-width="9" stroke-linecap="round"/><path d="M214 208C214 198 226 194 232 200L224 206L228 214L236 210C238 220 228 226 220 220Z" fill="#9ca3af"/>`;
      break;
    case 'usb':
      item = `<rect x="200" y="204" width="12" height="18" rx="1.5" fill="#cbd5e1"/><rect x="203" y="208" width="2.5" height="4" fill="#475569"/><rect x="206.5" y="208" width="2.5" height="4" fill="#475569"/><rect x="196" y="220" width="20" height="40" rx="5" fill="#0f172a"/><circle cx="206" cy="232" r="2.5" fill="#ef4444"/><path d="M201 244H211" stroke="#22c55e" stroke-width="2"/>`;
      break;
    case 'pizza':
      item = `<path d="M204 198L230 262H182Z" fill="#fbbf24"/><path d="M182 262H230" stroke="#b45309" stroke-width="9" stroke-linecap="round"/><circle cx="204" cy="222" r="4.5" fill="#dc2626"/><circle cx="196" cy="244" r="5" fill="#dc2626"/><circle cx="214" cy="246" r="4.5" fill="#dc2626"/>`;
      break;
    case 'floppy':
      item = `<g transform="rotate(-8 206 236)"><rect x="186" y="212" width="40" height="44" rx="3" fill="#1e293b"/><rect x="196" y="212" width="20" height="12" fill="#94a3b8"/><rect x="208" y="214" width="5" height="8" fill="#1e293b"/><rect x="192" y="232" width="28" height="20" rx="1.5" fill="#f8fafc"/><path d="M196 238H216M196 244H210" stroke="#60a5fa" stroke-width="2"/></g>`;
      break;
    case 'boba':
      item = `<path d="M212 222L222 194" stroke="#10b981" stroke-width="5" stroke-linecap="round"/><path d="M190 222H222L217 268H195Z" fill="#e8c9a4"/><rect x="188" y="216" width="36" height="8" rx="3" fill="#f8fafc" fill-opacity="0.9"/>${[[199, 258], [207, 260], [214, 256], [203, 251], [211, 250]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#3f2a1d"/>`).join('')}`;
      break;
    case 'keyboard': {
      const keys = [0, 1, 2].map((r) => Array.from({ length: 8 }, (_, c) => `<rect x="${154 + c * 11.5}" y="${246 + r * 9}" width="9" height="7" rx="1.5" fill="${(r + c) % 5 === 0 ? '#10b981' : '#e5e7eb'}"/>`).join('')).join('');
      return `<rect x="146" y="238" width="104" height="40" rx="7" fill="#1f2937"/>${keys}`;
    }
    case 'laptop':
      return `<path d="M150 226H244L236 270H158Z" fill="#334155"/><path d="M144 270H250L246 278H148Z" fill="#94a3b8"/><circle cx="197" cy="246" r="7" fill="#e2e8f0" opacity="0.85"/>`;
    case 'solderiron':
      item = `<g transform="rotate(16 206 264)"><path d="M206 190L202 204H210Z" fill="#f97316"/><circle cx="206" cy="192" r="7" fill="#fb923c" opacity="0.35"/><rect x="203" y="202" width="6" height="26" fill="#cbd5e1"/><rect x="199" y="226" width="14" height="10" rx="2" fill="#6b7280"/><rect x="198" y="234" width="16" height="38" rx="6" fill="#1d4ed8"/><path d="M202 244H210M202 252H210M202 260H210" stroke="#93c5fd" stroke-width="2"/></g><path d="M214 184C210 176 220 174 216 166M222 186C218 180 226 178 223 172" stroke="#ffffff" stroke-width="2.2" fill="none" opacity="0.5"/>`;
      break;
    case 'serverrack':
      return `<path d="M104 204C112 232 168 232 176 204" stroke="#111827" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.85"/><path d="M96 214L108 236M184 214L172 236" stroke="#111827" stroke-width="6" stroke-linecap="round" opacity="0.7"/><circle cx="108" cy="236" r="3" fill="#4ade80"/><circle cx="172" cy="236" r="3" fill="#f59e0b"/>`;
    case 'keytester':
      item = `<g transform="rotate(-10 207 233)"><rect x="184" y="211" width="46" height="42" rx="6" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/><rect x="189" y="216" width="16" height="14" rx="3" fill="#f87171"/><rect x="209" y="216" width="16" height="14" rx="3" fill="#93c5fd"/><rect x="189" y="234" width="16" height="14" rx="3" fill="#fde047"/><rect x="209" y="234" width="16" height="14" rx="3" fill="#c084fc"/></g>`;
      break;
    case 'devboard':
      item = `<g transform="rotate(12 207 233)"><rect x="185" y="207" width="44" height="54" rx="4" fill="#047857" stroke="#a7f3d0" stroke-width="2"/><path d="M191 214V254M223 214V254" stroke="#fde68a" stroke-width="3" stroke-dasharray="2 4"/><rect x="198" y="222" width="18" height="19" rx="2" fill="#172033"/><path d="M198 226H194M198 232H194M216 226H220M216 232H220" stroke="#f8fafc" stroke-width="1.5"/><rect x="201" y="251" width="12" height="10" rx="2" fill="#cbd5e1"/><circle cx="208" cy="215" r="3" fill="#bef264"/></g>`;
      break;
    case 'ethernet':
      item = `<path d="M206 213V224C206 244 230 246 230 229C230 213 192 219 192 241C192 257 213 260 219 258" fill="none" stroke="#312e81" stroke-width="9" stroke-linecap="round"/><path d="M206 213V224C206 244 230 246 230 229C230 213 192 219 192 241C192 257 213 260 219 258" fill="none" stroke="#818cf8" stroke-width="5" stroke-linecap="round"/><rect x="199" y="192" width="14" height="23" rx="2" fill="#c7d2fe"/><path d="M202 194V201M206 194V201M210 194V201" stroke="#a16207" stroke-width="1.3"/>`;
      break;
    case 'trophy':
      item = `<path d="M190 190H224C224 214 218 226 207 228C196 226 190 214 190 190Z" fill="#f5c542" stroke="#a8741a" stroke-width="2.5"/><path d="M190 196C178 196 178 214 192 216M224 196C236 196 236 214 222 216" stroke="#d9a31a" stroke-width="3.5" fill="none"/><rect x="203" y="228" width="8" height="14" fill="#d9a31a"/><rect x="194" y="240" width="26" height="12" rx="3" fill="#7c4a12"/><path d="M207 198L209 204L215 205L210.500 209L212 215L207 212L202 215L203.500 209L199 205L205 204Z" fill="#fff4c2"/><path d="M196 194C196 206 200 216 204 222" stroke="#ffffff88" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
      break;
    default:
      return '';
  }
  return item + hand;
}

// Read DiceBear's generated group boundaries structurally, retaining only its
// artwork. Anchors and paint order are owned here, not by the supplier's SVG.
// This tokenization only handles trusted, generated SVG (attribute values are escaped).
function svgChildren(svg: string): { tag: string; inner: string }[] {
  const children: { tag: string; inner: string }[] = [];
  let depth = 0;
  let tag = '';
  let start = 0;
  for (const match of svg.matchAll(/<[^>]+>/g)) {
    const token = match[0];
    const index = match.index ?? 0;
    if (token.startsWith('</')) {
      if (--depth === 0) children.push({ tag, inner: svg.slice(start, index) });
    } else if (token.endsWith('/>')) {
      if (depth === 0) children.push({ tag: token, inner: '' });
    } else if (depth++ === 0) {
      tag = token;
      start = index + token.length;
    }
  }
  return children;
}

function diceBearParts(options: Record<string, unknown>) {
  const avatar = createAvatar(avataaars, options as never).toString();
  const groups = svgChildren(svgChildren(avatar)[0]?.inner ?? '');
  const canvas = groups.find(({ tag }) => tag === '<g transform="translate(8)">');
  return new Map(svgChildren(canvas?.inner ?? '').filter(({ tag }) => tag.startsWith('<g '))
    .map(({ tag, inner }) => [tag.match(/transform="([^"]+)"/)?.[1], inner]));
}

function bustOverlay(outfit: string): string {
  const shade = outfit === 'labcoat' || outfit === 'fieldlabcoat' ? '#64748b' : '#000000';
  const curve = `<path d="M96 263C99 271 107 275 117 274" stroke="${shade}" stroke-opacity="0.2" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  const cleavage = outfit === 'scoop' || outfit === 'vneck'
    ? '<path d="M140 234V241" stroke="#00000026" stroke-width="2" stroke-linecap="round"/>'
    : '';
  return both(curve) + cleavage;
}

const FEM_BROWS: Record<string, string> = {
  defaultNatural: 'default',
  raisedExcitedNatural: 'raisedExcited',
  upDownNatural: 'upDown',
  sadConcernedNatural: 'sadConcerned',
  angryNatural: 'angry',
};

// Measured hair silhouettes: topmost pixel and half-width from x 140 up to y 70 / y 110.
type HairFit = { top: number; h70: number; h110: number };
const BALD: HairFit = { top: 36, h70: 54, h110: 66 };
const HAIR_FIT: Record<string, HairFit> = {
  short: { top: 17, h70: 58, h110: 59 }, buzz: { top: 35, h70: 53, h110: 57 }, sidepart: { top: 35, h70: 53, h110: 57 },
  widow: { top: 30, h70: 53, h110: 55 }, receding: { top: 30, h70: 56, h110: 63 }, professor: { top: 30, h70: 75, h110: 87 },
  round: { top: 26, h70: 56, h110: 59 }, wavy: { top: 10, h70: 62, h110: 62 }, curly: { top: 9, h70: 60, h110: 60 },
  shaggy: { top: 23, h70: 80, h110: 83 }, mullet: { top: 24, h70: 81, h110: 84 }, frizzle: { top: 9, h70: 57, h110: 57 },
  bob: { top: 20, h70: 72, h110: 87 }, blunt: { top: 20, h70: 70, h110: 84 }, shoulder: { top: 18, h70: 71, h110: 83 },
  long: { top: 15, h70: 70, h110: 72 }, sleek: { top: 18, h70: 71, h110: 74 }, strand: { top: 18, h70: 71, h110: 74 },
  waves: { top: 16, h70: 70, h110: 86 }, curls: { top: 10, h70: 98, h110: 100 }, afro: { top: 0, h70: 106, h110: 116 },
  afroband: { top: 0, h70: 121, h110: 132 }, bun: { top: 0, h70: 56, h110: 59 }, locs: { top: 14, h70: 87, h110: 93 },
  dread: { top: 19, h70: 60, h110: 60 }, flowers: { top: 12, h70: 73, h110: 76 }, mohawk: { top: 8, h70: 56, h110: 58 },
  shavedsides: { top: 10, h70: 58, h110: 62 }, bighair: { top: 12, h70: 102, h110: 106 }, dreads2: { top: 14, h70: 72, h110: 82 },
};

// Crown-fitting headwear. Each rim is anchored at the temples; wide hair
// widens the rim a little, then flares out beneath it instead of scaling up
// the entire hat to match the hairstyle. Winter hats retain side/back hair.
const HAT_RIMS: Record<string, { side: number; center: number; scale: number; lift?: number; height?: number }> = {
  beanie: { side: 100, center: 86, scale: .93, lift: 2 },
  cap: { side: 101, center: 99, scale: .91, lift: 7 },
  hardhat: { side: 105, center: 106, scale: .93, lift: 7 },
  propeller: { side: 98, center: 96, scale: .96, lift: 2 },
  fedora: { side: 90, center: 94, scale: .92, lift: 2 },
  wizard: { side: 93, center: 97, scale: .92, height: .94 },
  tinfoil: { side: 96, center: 93, scale: 1, lift: 1 },
  beret: { side: 84, center: 82, scale: .94 },
  buckethat: { side: 91, center: 91, scale: .94, lift: 1 },
  gogglecap: { side: 89, center: 83, scale: .98 },
  winterhat1: { side: 78, center: 73, scale: .96 },
  winterhat2: { side: 89, center: 77, scale: .96, height: .94 },
  winterhat3: { side: 101, center: 87, scale: .94, lift: 2, height: .92 },
  winterhat4: { side: 72, center: 72, scale: .98 },
};

const at = (dx: number, dy: number, sx: number, sy: number, px: number, py: number, svg: string) =>
  `<g transform="translate(${(px + dx).toFixed(1)} ${(py + dy).toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-px} ${-py})">${svg}</g>`;

function fitHeadgear(head: string, hair: string, svg: string): { svg: string; clip?: string } {
  if (!svg) return { svg };
  const fit = HAIR_FIT[hair] ?? BALD;
  const rim = HAT_RIMS[head];
  if (rim) {
    const volume = Math.min(1, Math.max(0, (fit.h70 - 60) / 42));
    const sx = rim.scale + .17 * volume;
    const lift = rim.lift ?? 0;
    const side = rim.side - lift;
    const sy = rim.height ?? 1;
    const center = side + (rim.center - rim.side) * sy - 3;
    const half = 54 + 11 * volume;
    const l = 140 - half;
    const r = 140 + half;
    return {
      svg: at(0, -lift, sx, sy, 140, rim.side, svg),
      clip: `M0 ${side + 43}C${l - 24} ${side + 42} ${l - 36} ${side + 15} ${l} ${side - 3}Q140 ${2 * center - side + 3} ${r} ${side - 3}C${r + 36} ${side + 15} ${r + 24} ${side + 42} 280 ${side + 43}V280H0Z`,
    };
  }
  const crown = Math.min(fit.top, 36);
  switch (head) {
    case 'bandana':
      return { svg: at(0, 3, Math.min(1.48, Math.max(.94, (fit.h70 + 3) / 63)), 1, 140, 70, svg) };
    case 'headphones': {
      // The speaker cups track the ears/outer hair; the band clears the bulk.
      const sx = Math.min(1.55, Math.max(.9, (fit.h110 + 8) / 71));
      const sy = fit.top < 12 && hair !== 'bun' && hair !== 'mohawk' ? 1.07 : .91;
      return { svg: at(0, 4, sx, sy, 140, 118, svg) };
    }
    case 'crown':
      return { svg: at(0, Math.max(0, crown - 27), crown < 18 ? .89 : .95, crown < 18 ? .88 : .92, 140, 49, svg) };
    case 'catears':
      return { svg: at(0, Math.max(-7, crown - 24), fit.h70 > 78 ? 1.22 : 1, .95, 140, 61, svg) };
    case 'cathedral':
      return { svg: at(0, Math.max(-15, crown - 31), fit.h70 > 78 ? 1.13 : .97, .97, 140, 70, svg) };
    case 'astralhorns':
      return { svg: at(0, Math.max(-6, crown - 27), Math.min(1.34, Math.max(.92, fit.h70 / 65)), .96, 140, 65, svg) };
    case 'satellite':
      return { svg: at(0, Math.max(0, crown - 24), .96, .95, 140, 52, svg) };
    case 'halo':
      return { svg: at(0, Math.max(4, crown - 28), fit.h70 > 78 ? 1.16 : 1, 1, 140, 14, svg) };
    case 'vr':
      return { svg: at(0, 1, 1.04, .94, 140, 112, svg) };
    case 'hackermask':
      return { svg: at(0, -1, .97, .94, 140, 122, svg) };
    default:
      return { svg };
  }
}

// Drawn behind the character so it reads as a backpack peeking out past the shoulders.
function backpackBehind(held: string): string {
  if (held !== 'serverrack') return '';
  const unit = (x: number, y: number) => `<rect x="${x}" y="${y}" width="40" height="18" rx="3" fill="#374151" stroke="#111827" stroke-width="2"/><circle cx="${x + 8}" cy="${y + 9}" r="2.5" fill="#4ade80"/><circle cx="${x + 16}" cy="${y + 9}" r="2.5" fill="${(x + y) % 3 ? '#f59e0b' : '#ef4444'}"/><path d="M${x + 24} ${y + 9}H${x + 34}" stroke="#9ca3af" stroke-width="2"/>`;
  const side = (x: number) => `<rect x="${x - 4}" y="132" width="48" height="120" rx="6" fill="#1f2937" stroke="#0b1220" stroke-width="3"/>${[0, 1, 2, 3, 4].map((i) => unit(x, 138 + i * 22)).join('')}`;
  return side(10) + side(230);
}

const translated = (x: number, y: number, inner: string) => `<g transform="translate(${x} ${y})">${inner}</g>`;

// The three face components share the exact same canvas, regardless of the
// size of their paths (e.g. a wink, tear, raised brow or wide-open mouth).
const anchor = (name: string, x: number, y: number, inner: string) =>
  `<g class="zd-${name}" style="transform-box:view-box;transform-origin:${x}px ${y}px">${inner}</g>`;

export const PORTRAIT_LAYERS = [
  'backdrop', 'glow', 'back', 'body', 'outfit', 'neck', 'face', 'face-marks', 'hair', 'covering', 'eyewear', 'headgear', 'held', 'frame',
] as const;

const GLOWS: Record<string, string> = {
  glowgreen: '#4ade80', glowcyan: '#22d3ee', glowred: '#f87171', glowpurple: '#c084fc',
  glowgold: '#facc15', glowhalo: '#f0abfc', glowember: '#fb923c', glowalert: '#f43f5e',
};

const FRAMES: Record<string, { color: string; inner?: string; dash?: string }> = {
  framesteel: { color: '#94a3b8', inner: '#e2e8f080' },
  frameneon: { color: '#f0abfc', inner: '#d946ef' },
  framecircuit: { color: '#34d399', dash: '9 6' },
  framegold: { color: '#fbbf24', inner: '#fef3c7' },
  frameglitch: { color: '#f472b6', inner: '#67e8f9' },
  framebug: { color: '#a3e635', dash: '2 4' },
  framelaurel: { color: '#bbf7d0', inner: '#ca8a04' },
  frameroot: { color: '#f87171', inner: '#7f1d1d' },
  frameterminal: { color: '#4ade80', inner: '#14532d' },
};

function glowOverlay(id: string, animate: boolean): string {
  const color = GLOWS[id];
  if (!color) return '';
  // Fade into the backdrop, rather than compositing a light over the portrait.
  return `<g${animate && id === 'glowhalo' ? ' class="zd-cosmetic-pulse"' : ''}>${[18, 12, 6, 2].map((width, i) =>
    `<rect x="1" y="1" width="278" height="278" rx="47" stroke="${color}" stroke-width="${width}" opacity="${[.13, .2, .38, .95][i]}"/>`,
  ).join('')}</g>`;
}

function frameOverlay(id: string, animate: boolean): string {
  const frame = FRAMES[id];
  if (!frame) return '';
  return `<rect x="2" y="2" width="276" height="276" rx="46" stroke="${frame.color}" stroke-width="4"${frame.dash ? ` stroke-dasharray="${frame.dash}"` : ''}/>`
    + (frame.inner ? `<rect x="5" y="5" width="270" height="270" rx="43" stroke="${frame.inner}" stroke-width="1.5"/>` : '')
    + (animate && id === 'frameglitch' ? '<rect class="zd-cosmetic-glitch" x="2" y="2" width="276" height="276" rx="46" stroke="#67e8f9" stroke-width="4" opacity="0"/>' : '');
}

const RAIN = `<g class="zd-cosmetic-rain" opacity=".45">${[19, 53, 89, 128, 178, 232, 261].map((x, i) =>
  `<path d="M${x} -38V284" stroke="${i % 2 ? '#34d399' : '#a7f3d0'}" stroke-width="${i % 3 + 1}" stroke-dasharray="${9 + i} ${23 - i}" stroke-dashoffset="${i * 11}"/>`,
).join('')}</g>`;

// Split the original Avataaars silhouette so the garment can sit below the
// neck and the animated head can move independently of the torso.
const BODY = 'M116 175H164v24h4a72 72 0 0 1 72 72v9H40v-9a72 72 0 0 1 72-72h4Z';
const HEAD = 'M140 36a56 56 0 0 0-56 56v6.17A12 12 0 0 0 74 110v14a12 12 0 0 0 10.3 11.88A56 56 0 0 0 140 186a56 56 0 0 0 55.7-50.12A12 12 0 0 0 206 124v-14a12 12 0 0 0-10-11.83V92a56 56 0 0 0-56-56Z';
const NECK_SHADOW = '<path d="M116 177v12a56 56 0 0 0 48 0v-12Z" fill="#000" fill-opacity=".1"/>';

/** Scope every generated definition and its local references to this inline portrait. */
export function namespaceAvatarIds(svg: string, prefix: string): string {
  return svg
    .replace(/(\sid=")([^"]+)"/g, `$1${prefix}-$2"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
    .replace(/(\s(?:xlink:)?href="#)([^"]+)"/g, `$1${prefix}-$2"`);
}

export function buildAvatarSvg(e: Equip, colors: { skin: string; hair: string; beard: string; outfit: string; eye?: EyeTint }, animate = false): string {
  const type = ARCHETYPES[e.base] ?? ARCHETYPES.generic;
  const fem = e.body === 'f';
  const covering = COVERING_TOPS[e.head];
  const winter = WINTER_TOPS[e.head];
  const top = covering ?? HAIR_TOPS[e.hair];
  const beard = BEARDS[e.beard ?? 'none'];
  const outfitColor = LIGHT_UNDERSHIRT.has(e.outfit) ? '#f4f4f0' : colors.outfit;
  const brows = e.brows ?? 'defaultNatural';
  const eyeShape = e.eyeShape ?? 'default';
  const makeup = e.makeup ?? 'none';

  // DiceBear choices come from the catalog whitelists and fixed lookup tables.
  const options = {
    clip: false,
    seed: e.base,
    top: top ? [top] : undefined,
    topProbability: top ? 100 : 0,
    hatColor: covering ? [hex(colors.outfit)] : undefined,
    hairColor: [hex(colors.hair)],
    accessories: ACCESSORIES[e.eyes] ? [ACCESSORIES[e.eyes]] : undefined,
    accessoriesProbability: ACCESSORIES[e.eyes] ? 100 : 0,
    accessoriesColor: ['262e33'],
    facialHair: beard ? [beard] : undefined,
    facialHairProbability: beard ? 100 : 0,
    facialHairColor: [hex(colors.beard)],
    clothing: [CLOTHING[e.outfit] ?? 'hoodie'],
    clothingGraphic: [e.clothingGraphic ?? 'skull'],
    clothesColor: [hex(outfitColor)],
    skinColor: [hex(colors.skin)],
    eyes: [eyeShape],
    eyebrows: [fem ? FEM_BROWS[brows] ?? brows : brows],
    mouth: [e.mouth ?? 'smile'],
  };
  const parts = diceBearParts(options);
  const clothes = parts.get('translate(0 170)') ?? '';
  const tailored = NEW_OUTFITS.has(e.outfit);
  const outfit = (tailored ? tailoredOutfit(e.outfit, colors.outfit, e.pattern)
    : translated(8, 170, clothes) + (e.outfit !== 'vest' ? fabricPattern(e.pattern, legacyFabric(clothes, outfitColor)) : ''))
    + (fem ? bustOverlay(e.outfit) : '')
    + outfitOverlay(e.outfit, colors.outfit, e.pattern)
    // Keep the pin; older full-chest signatures would obscure the new tailoring.
    + (tailored ? `<g transform="translate(23 75) scale(.73)">${pinOverlay(type)}</g>` : type.signature + pinOverlay(type));

  const rawEyes = parts.get('translate(76 90)') ?? '';
  // Tears stay on the cheek when eyelids close or the character glances.
  const tear = eyeShape === 'cry' ? rawEyes.match(/^<path [^>]+\/>/)?.[0] ?? '' : '';
  const { open, lid } = splitWink(rawEyes.slice(tear.length), eyeShape);
  const pupils = PUPILS[eyeShape];
  const eyeArt = translated(84, 90, pupils ? coloredEyes(open, eyeShape, pupils, colors.eye) : open)
    + lashesOverlay(makeup, fem, eyeShape);
  const blink = pupils
    ? anchor('blink', 140, 112, eyeArt)
      + `<g class="zd-blink zd-blink-lids" opacity="0">${translated(84, 90, blinkLids(eyeShape, pupils))}</g>`
    : eyeArt;
  const eyes = anchor('eyes', 140, 112, blink + (lid ? translated(84, 90, lid) : ''));
  const browArt = (parts.get('translate(76 82)') ?? '').replace('fill="#DADADA"', `fill="${colors.hair}"`);
  const face = `<path d="${HEAD}" fill="${colors.skin}"/>`
    + translated(57, 72, parts.get('translate(49 72)') ?? '')
    + anchor('mouth', 140, 155, translated(86, 134, parts.get('translate(78 134)') ?? ''))
    + translated(112, 122, parts.get('translate(104 122)') ?? '')
    + eyes + anchor('brows', 140, 99, translated(84, 82, browArt));

  const topArt = translated(7, 0, parts.get('translate(-1)') ?? '');
  const hairInner = covering ? '' : topArt + hairOverlay(e.hair, colors.hair);
  const hatArt = winter ? translated(7, 0, diceBearParts({ ...options, top: [winter], topProbability: 100, hatColor: [hex(colors.outfit)] }).get('translate(-1)') ?? '') : headgearOverlay(e.head);
  const hat = fitHeadgear(e.head, e.hair, hatArt);
  const hair = hat.clip
    ? `<defs><clipPath id="underhat"><path d="${hat.clip}"/></clipPath></defs><g clip-path="url(#underhat)">${hairInner}</g>`
    : hairInner;

  const layers: Record<typeof PORTRAIT_LAYERS[number], string> = {
    backdrop: (BACKDROPS[e.backdrop ?? 'none'] ?? type.backdrop) + (animate && e.backdrop === 'bdmatrix' ? RAIN : '') + (type.emblem ?? ''),
    glow: glowOverlay(e.glow ?? 'none', animate),
    back: backpackBehind(e.held),
    body: `<path d="${BODY}" fill="${colors.skin}"/>`,
    outfit,
    neck: e.outfit === 'turtleneck' ? '' : NECK_SHADOW,
    face,
    'face-marks': ageOverlay(Math.min(4, Math.max(0, Number(e.age) || 0))) + faceMarkOverlay(e.faceMark, colors.skin) + blushOverlay(makeup)
      + translated(84, 90, tear) + (e.head === 'hijab' ? '' : earringsOverlay(e.earrings ?? 'none')),
    hair,
    covering: covering ? topArt : '',
    eyewear: translated(70, 42, parts.get('translate(62 42)') ?? '') + eyewearOverlay(e.eyes),
    headgear: hat.svg,
    held: heldOverlay(e.held, colors.skin),
    frame: frameOverlay(e.frame ?? 'none', animate),
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 280" fill="none">'
    + '<metadata>Portrait artwork based on Avataaars by Pablo Stanley (https://avataaars.com/).</metadata>'
    + '<defs><clipPath id="card"><rect width="280" height="280" rx="48"/></clipPath></defs><g clip-path="url(#card)">'
    + PORTRAIT_LAYERS.map((layer) => `<g data-layer="${layer}">${layers[layer]}</g>`).join('') + '</g></svg>';
}
