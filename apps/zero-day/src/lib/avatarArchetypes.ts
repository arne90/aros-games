// Developer-type identity: a backdrop scene, a floating emblem behind the character, a chest pin and one exclusive signature piece, all in the shared 280x280 avatar canvas.

export interface Archetype {
  pin: string;
  pinColor: string;
  backdrop: string;
  signature: string;
  emblem?: string;
}

const mono = 'font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="700"';

const grad = (id: string, a: string, b: string) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="280" height="280" fill="url(#${id})"/>`;

const textLines = (lines: string[], x: number, y: number, step: number, color: string, size: number) =>
  lines.map((l, i) => `<text x="${x}" y="${y + i * step}" ${mono} font-size="${size}" fill="${color}">${l}</text>`).join('');

const floatEmblem = (inner: string) => `<g transform="translate(40 48)">${inner}</g>`;

export const ARCHETYPES: Record<string, Archetype> = {
  generic: {
    pin: 'NEW',
    pinColor: '#2f9e75',
    backdrop: grad('bg', '#115e59', '#0b3b38')
      + textLines(['hello, world!', 'console.log(1)', 'git commit -m', '"first!!"'], 160, 40, 26, '#5eead433', 15),
    signature: '<path d="M116 202L140 246L164 202" fill="none" stroke="#f59e0b" stroke-width="5"/><rect x="124" y="242" width="32" height="26" rx="4" fill="#fff7ed" stroke="#f59e0b" stroke-width="3"/><rect x="129" y="248" width="10" height="10" rx="2" fill="#2f9e75"/><path d="M142 251H151M142 257H149" stroke="#9a3412" stroke-width="2.5"/>',
  },
  frontend: {
    pin: '</>',
    pinColor: '#e0598b',
    backdrop: grad('bg', '#fde2e4', '#fbcfe8')
      + '<rect x="16" y="22" width="78" height="54" rx="10" fill="#fb7185" opacity="0.55"/><rect x="190" y="40" width="74" height="40" rx="10" fill="#38bdf8" opacity="0.5"/><rect x="200" y="96" width="56" height="56" rx="28" fill="#facc15" opacity="0.5"/><rect x="18" y="96" width="50" height="70" rx="10" fill="#a3e635" opacity="0.45"/><path d="M236 170L236 204L246 194L254 212L261 208L253 191L266 190Z" fill="#111827"/>'
      + '<g transform="rotate(-24 226 24)"><rect x="200" y="20" width="46" height="9" rx="2" fill="#facc15"/><path d="M246 20L258 24.5L246 29Z" fill="#fcd34d"/><path d="M254 23L258 24.5L254 26Z" fill="#1f2937"/><rect x="194" y="20" width="7" height="9" rx="2" fill="#f472b6"/></g>',
    signature: '',
  },
  sysadmin: {
    pin: 'KPI',
    pinColor: '#3b6ea5',
    backdrop: grad('bg', '#1e3a8a', '#172554')
      + '<rect x="20" y="150" width="22" height="50" fill="#60a5fa55"/><rect x="50" y="120" width="22" height="80" fill="#60a5fa77"/><rect x="208" y="96" width="22" height="104" fill="#60a5fa99"/><rect x="238" y="60" width="22" height="140" fill="#93c5fdbb"/><path d="M18 110L60 86L214 56L258 24" stroke="#fbbf24" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M244 22H260V38" stroke="#fbbf24" stroke-width="5" fill="none" stroke-linecap="round"/>'
      + `<text x="22" y="44" ${mono} font-size="22" fill="#bfdbfe88">Q4</text>`,
    signature: '<path d="M132 202H148L152 212L144 216H136L128 212Z" fill="#b91c1c"/><path d="M136 216H144L154 266L140 280L126 266Z" fill="#dc2626"/><path d="M134 232L150 226M131 250L152 242" stroke="#fca5a5" stroke-width="3"/>',
  },
  hipster: {
    pin: 'JAVA',
    pinColor: '#9a5b2e',
    backdrop: grad('bg', '#78350f', '#451a03')
      + Array.from({ length: 9 }, (_, i) => {
        const x = 24 + (i % 3) * 30 + (i > 5 ? 190 : 0);
        const y = 40 + Math.floor(i / 3) * 40;
        return `<ellipse cx="${x}" cy="${y}" rx="9" ry="13" fill="#d9770633" transform="rotate(30 ${x} ${y})"/>`;
      }).join('')
      + '<rect x="196" y="26" width="70" height="46" rx="6" fill="#1c1917" stroke="#a8a29e" stroke-width="3"/>'
      + `<text x="231" y="54" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="16" fill="#fef3c7">Java</text>`
      + '<path d="M44 190H76L72 222H48Z" fill="#fef3c7"/><path d="M76 198C88 198 88 212 74 212" stroke="#fef3c7" stroke-width="4" fill="none"/><path d="M54 182C50 174 58 172 54 164M66 182C62 174 70 172 66 164" stroke="#fef3c799" stroke-width="3" fill="none"/>',
    signature: '<path d="M102 198C116 216 164 216 178 198L188 214C166 234 114 234 92 214Z" fill="#b45309"/><path d="M100 206L106 222M120 214L122 228M140 216V230M160 214L158 228M180 206L174 222" stroke="#fbbf24" stroke-width="3"/><path d="M162 222L172 268L184 264L178 222Z" fill="#b45309"/>',
  },
  backend: {
    pin: '{ }',
    pinColor: '#4b5563',
    backdrop: grad('bg', '#374151', '#1f2937')
      + `<text x="16" y="200" ${mono} font-size="170" fill="#ffffff10">{</text><text x="190" y="200" ${mono} font-size="170" fill="#ffffff10">}</text>`
      + textLines(['"id": 42,', '"ok": true,', '"data": []'], 18, 40, 22, '#86efac55', 13),
    signature: '<path d="M200 204C230 214 246 240 236 280" stroke="#3b82f6" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="190" y="194" width="22" height="18" rx="3" fill="#e5e7eb" stroke="#64748b" stroke-width="2"/><path d="M195 200V206M201 200V206M207 200V206" stroke="#ca8a04" stroke-width="2"/>',
  },
  devops: {
    pin: '$_',
    pinColor: '#1f2937',
    backdrop: '<rect width="280" height="280" fill="#020617"/>'
      + textLines(['$ ssh prod', '$ crontab -e', '$ sudo !!', '$ tail -f log', '$ make deploy', '$ _'], 14, 34, 32, '#22c55e88', 14),
    signature: '',
    emblem: floatEmblem('<path d="M0 -22L6 -6L22 0L6 6L0 22L-6 6L-22 0L-6 -6Z" fill="#a3e635"/><path d="M26 -26L29 -19L36 -16L29 -13L26 -6L23 -13L16 -16L23 -19Z" fill="#bef264"/><path d="M-22 18L-20 23L-15 25L-20 27L-22 32L-24 27L-29 25L-24 23Z" fill="#bef264"/>'),
  },
  sre: {
    pin: '!!',
    pinColor: '#d64545',
    backdrop: grad('bg', '#450a0a', '#1c0505')
      + '<path d="M0 200L50 196L80 198L104 120L120 210L170 192L280 198" stroke="#f87171" stroke-width="4" fill="none"/><circle cx="36" cy="40" r="20" fill="#ef4444" opacity="0.75"/><circle cx="36" cy="40" r="34" fill="#ef4444" opacity="0.2"/><circle cx="244" cy="40" r="20" fill="#ef4444" opacity="0.75"/><circle cx="244" cy="40" r="34" fill="#ef4444" opacity="0.2"/>',
    signature: '<g transform="rotate(-8 112 222)"><rect x="96" y="208" width="34" height="24" rx="5" fill="#1f2937" stroke="#9ca3af" stroke-width="2"/><rect x="101" y="213" width="18" height="10" rx="2" fill="#4ade80"/><circle cx="124" cy="218" r="3.5" fill="#ef4444"/></g>',
  },
  game: {
    pin: 'FPS',
    pinColor: '#0e7490',
    backdrop: grad('bg', '#0c1a4b', '#020617')
      + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 40} 0V280M0 ${i * 40}H280" stroke="#22d3ee1f" stroke-width="2"/>`).join('')
      + '<circle cx="60" cy="140" r="90" fill="#22d3ee" opacity="0.18"/><circle cx="220" cy="140" r="90" fill="#f0abfc" opacity="0.18"/>',
    signature: '',
    emblem: floatEmblem('<path d="M0 -24L24 16H-24Z" fill="#22d3ee33" stroke="#67e8f9" stroke-width="3" stroke-linejoin="round"/><path d="M0 -24L0 4L24 16M0 4L-24 16" stroke="#67e8f9" stroke-width="2" fill="none"/>'),
  },
  qa: {
    pin: 'BUG',
    pinColor: '#b45309',
    backdrop: grad('bg', '#fef9c3', '#fde68a')
      + '<rect x="14" y="120" width="52" height="52" rx="4" fill="#fde047" transform="rotate(-6 40 146)"/><rect x="212" y="30" width="54" height="54" rx="4" fill="#f9a8d4" transform="rotate(7 239 57)"/><rect x="216" y="112" width="50" height="50" rx="4" fill="#93c5fd" transform="rotate(-4 241 137)"/><path d="M28 134L52 158M52 134L28 158" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/><path d="M226 50L254 66M254 50L226 66" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/><path d="M226 140L238 150L256 128" stroke="#16a34a" stroke-width="5" fill="none" stroke-linecap="round"/>',
    signature: '',
    emblem: floatEmblem('<circle r="16" fill="#e0f2fe" stroke="#475569" stroke-width="5"/><path d="M12 12L28 28" stroke="#475569" stroke-width="8" stroke-linecap="round"/><ellipse cx="-1" cy="1" rx="5" ry="7" fill="#b45309"/><path d="M-8 -3H6M-8 5H6" stroke="#b45309" stroke-width="2"/>'),
  },
  data: {
    pin: 'p<.05',
    pinColor: '#2563eb',
    backdrop: '<rect width="280" height="280" fill="#eff6ff"/>'
      + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 40} 0V280M0 ${i * 40}H280" stroke="#bfdbfe" stroke-width="2"/>`).join('')
      + [[20, 190], [34, 168], [52, 172], [70, 140], [212, 96], [230, 80], [246, 62], [262, 44], [226, 110], [44, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#2563eb"/>`).join('')
      + '<path d="M10 200L270 30" stroke="#f97316" stroke-width="4" stroke-dasharray="10 8"/>',
    signature: '',
    emblem: floatEmblem('<rect x="-24" y="-24" width="48" height="48" rx="8" fill="#ffffff" stroke="#2563eb" stroke-width="3"/><rect x="-16" y="2" width="8" height="14" fill="#60a5fa"/><rect x="-4" y="-8" width="8" height="24" fill="#2563eb"/><rect x="8" y="-14" width="8" height="30" fill="#f97316"/>'),
  },
  indie: {
    pin: 'MRR',
    pinColor: '#16a34a',
    backdrop: grad('bg', '#fb923c', '#7c2d12')
      + '<circle cx="230" cy="70" r="34" fill="#fde68a" opacity="0.85"/><path d="M20 260C60 180 120 120 200 90" stroke="#fff7ed99" stroke-width="4" stroke-dasharray="8 10" fill="none"/>'
      + [[40, 40], [90, 24], [250, 150], [26, 120]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff7ed"/>`).join(''),
    signature: '',
    emblem: floatEmblem('<g transform="rotate(40)"><path d="M0 -28C12 -16 12 4 8 16H-8C-12 4 -12 -16 0 -28Z" fill="#f8fafc"/><circle cy="-8" r="5" fill="#38bdf8"/><path d="M-8 6L-16 18L-8 16ZM8 6L16 18L8 16Z" fill="#ef4444"/><path d="M-5 17L0 30L5 17Z" fill="#facc15"/></g>'),
  },
  legacy: {
    pin: 'COBOL',
    pinColor: '#57534e',
    backdrop: grad('bg', '#57534e', '#292524')
      + [14, 214].map((x) => `<rect x="${x}" y="20" width="52" height="200" rx="4" fill="#1c1917" stroke="#78716c" stroke-width="3"/>`
        + [0, 1, 2, 3, 4, 5].map((r) => `<rect x="${x + 6}" y="${30 + r * 31}" width="40" height="22" rx="2" fill="#44403c"/><circle cx="${x + 14}" cy="${41 + r * 31}" r="3" fill="${r % 2 ? '#f59e0b' : '#4ade80'}"/>`).join('')).join(''),
    signature: '',
    emblem: floatEmblem('<rect x="-22" y="-22" width="44" height="44" rx="3" fill="#1e3a8a"/><rect x="-12" y="-22" width="24" height="14" fill="#cbd5e1"/><rect x="4" y="-20" width="5" height="10" fill="#1e3a8a"/><rect x="-14" y="2" width="28" height="18" rx="2" fill="#f8fafc"/><path d="M-9 8H9M-9 14H5" stroke="#94a3b8" stroke-width="2"/>'),
  },
  ai: {
    pin: 'AI',
    pinColor: '#0891b2',
    backdrop: grad('bg', '#083344', '#020617')
      + (() => {
        const nodes = [[30, 50], [30, 120], [30, 190], [250, 40], [250, 110], [250, 180], [70, 86], [210, 76], [70, 156], [210, 146]];
        const links = [[0, 6], [1, 6], [1, 8], [2, 8], [3, 7], [4, 7], [4, 9], [5, 9]];
        return links.map(([a, b]) => `<path d="M${nodes[a][0]} ${nodes[a][1]}L${nodes[b][0]} ${nodes[b][1]}" stroke="#22d3ee55" stroke-width="2.5"/>`).join('')
          + nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#67e8f9"/>`).join('');
      })(),
    signature: '',
    emblem: [[64, 60, 1], [222, 36, 0.7], [216, 158, 0.55]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -20C2 -6 6 -2 20 0C6 2 2 6 0 20C-2 6 -6 2 -20 0C-6 -2 -2 -6 0 -20Z" fill="#f0fdfa"/>`).join(''),
  },
  crypto: {
    pin: '\u20bf',
    pinColor: '#d97706',
    backdrop: '<defs><radialGradient id="bg" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#facc15"/><stop offset="0.55" stop-color="#a16207"/><stop offset="1" stop-color="#1c1917"/></radialGradient></defs><rect width="280" height="280" fill="url(#bg)"/>'
      + [[20, 130, 60], [44, 100, 90], [68, 80, 70], [212, 60, 70], [236, 40, 60], [260, 20, 70]].map(([x, y, h], i) => `<path d="M${x} ${y - 10}V${y + h + 10}" stroke="#fef3c7aa" stroke-width="2"/><rect x="${x - 7}" y="${y}" width="14" height="${h}" fill="${i % 3 === 1 ? '#ef4444cc' : '#22c55ecc'}"/>`).join(''),
    signature: '<path d="M108 200C116 236 164 236 172 200" stroke="#facc15" stroke-width="5" fill="none" stroke-dasharray="6 3"/><circle cx="140" cy="240" r="17" fill="#facc15" stroke="#a16207" stroke-width="3"/>'
      + `<text x="140" y="248" text-anchor="middle" ${mono} font-size="22" fill="#a16207">\u20bf</text>`,
  },
  tenx: {
    pin: '10x',
    pinColor: '#ca8a04',
    backdrop: grad('bg', '#38bdf8', '#e0f2fe')
      + '<circle cx="226" cy="58" r="30" fill="#fde047"/><rect y="186" width="280" height="94" fill="#0ea5e9"/><path d="M0 196C24 188 46 204 70 196C94 188 116 204 140 196C164 188 186 204 210 196C234 188 256 204 280 196" stroke="#f0f9ff" stroke-width="4" fill="none"/><path d="M38 200C34 150 40 110 54 80" stroke="#92400e" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M54 80C30 70 14 80 8 96M54 80C74 64 92 70 100 84M54 80C44 56 26 50 14 54M54 80C70 54 90 50 102 58" stroke="#16a34a" stroke-width="9" fill="none" stroke-linecap="round"/>',
    signature: Array.from({ length: 9 }, (_, i) => {
      const t = (i / 8) * Math.PI;
      const x = 140 - Math.cos(t) * 40;
      const y = 202 + Math.sin(t) * 26;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${['#f472b6', '#facc15', '#fb923c'][i % 3]}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#fff7ed"/>`;
    }).join(''),
  },
  basement: {
    pin: 'MOM',
    pinColor: '#7c2d12',
    backdrop: '<rect width="280" height="280" fill="#292018"/>'
      + Array.from({ length: 7 }, (_, r) => Array.from({ length: 6 }, (_, c) => `<rect x="${c * 52 - (r % 2 ? 26 : 0)}" y="${r * 30 + 70}" width="48" height="26" rx="3" fill="#4a3426"/>`).join('')).join('')
      + '<rect x="196" y="10" width="64" height="40" rx="3" fill="#bae6fd" stroke="#57534e" stroke-width="5"/><path d="M228 10V50" stroke="#57534e" stroke-width="4"/><path d="M196 50L130 280H280V50Z" fill="#fef9c3" opacity="0.08"/>'
      + '<path d="M34 170H50L56 228H28Z" fill="#a855f7aa"/><ellipse cx="42" cy="186" rx="6" ry="9" fill="#f0abfc"/><ellipse cx="44" cy="208" rx="5" ry="7" fill="#f0abfc"/><rect x="26" y="228" width="32" height="10" rx="2" fill="#a1a1aa"/><circle cx="42" cy="200" r="34" fill="#e879f9" opacity="0.15"/>',
    signature: '',
    emblem: floatEmblem('<g transform="rotate(-20)"><path d="M0 26L-22 -18C-8 -26 8 -26 22 -18Z" fill="#fbbf24"/><path d="M-22 -18C-8 -26 8 -26 22 -18L19 -12C6 -18 -6 -18 -19 -12Z" fill="#b45309"/><circle cx="-6" cy="-6" r="4.5" fill="#dc2626"/><circle cx="6" cy="4" r="4.5" fill="#dc2626"/><circle cx="-1" cy="14" r="3.5" fill="#dc2626"/></g>'),
  },
};

// Backdrop overrides equipped from the wardrobe (Equip.backdrop). "none" keeps the archetype's own scene.
export const BACKDROPS: Record<string, string> = {
  bdworkbench: grad('bgo', '#334155', '#172237')
    + Array.from({ length: 11 }, (_, i) => `<path d="M0 ${18 + i * 18}H280" stroke="#94a3b8" stroke-opacity=".12" stroke-width="2" stroke-dasharray="2 16"/>`).join('')
    + '<rect y="219" width="280" height="61" fill="#413329"/><path d="M0 220H280" stroke="#8f694c" stroke-width="3"/>'
    + '<rect x="208" y="46" width="48" height="30" rx="4" fill="#122033" stroke="#6b819b" stroke-width="2"/><path d="M214 65h6l6-10 7 12 6-7h10" fill="none" stroke="#86efac" stroke-width="2" stroke-linejoin="round"/>'
    + '<path d="M32 79v57m0-60v-7m0 11 8-7m-8 7-8-7" fill="none" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/><path d="M32 121v15" stroke="#f59e0b" stroke-width="8" stroke-linecap="round"/>',
  bdgrid: grad('bgo', '#1d4ed8', '#1e3a8a')
    + Array.from({ length: 15 }, (_, i) => `<path d="M${i * 20} 0V280M0 ${i * 20}H280" stroke="#bfdbfe${i % 5 ? '33' : '66'}" stroke-width="${i % 5 ? 1 : 2}"/>`).join('')
    + '<circle cx="224" cy="64" r="30" fill="none" stroke="#e0f2fe99" stroke-width="2"/><path d="M224 28V100M188 64H260" stroke="#e0f2fe66" stroke-width="1.5"/>'
    + `<text x="16" y="260" ${mono} font-size="12" fill="#e0f2fe99">REV A / SCALE 1:1</text>`,
  bdstars: grad('bgo', '#020617', '#1e1b4b')
    + Array.from({ length: 36 }, (_, i) => {
      const x = (i * 97 + 31) % 270 + 5;
      const y = (i * 53 + 17) % 190 + 6;
      return `<circle cx="${x}" cy="${y}" r="${i % 7 === 0 ? 2.6 : i % 3 === 0 ? 1.8 : 1.1}" fill="#f8fafc" opacity="${0.5 + (i % 4) * 0.12}"/>`;
    }).join('')
    + '<circle cx="222" cy="56" r="26" fill="#fef3c7"/><circle cx="212" cy="50" r="26" fill="#0b1030"/><path d="M0 250C60 224 120 238 180 226C220 218 250 224 280 214V280H0Z" fill="#0f172a"/>',
  bdserver: grad('bgo', '#0f172a', '#020617')
    + [10, 100, 190].map((x) => `<rect x="${x}" y="14" width="80" height="256" rx="4" fill="#111827" stroke="#334155" stroke-width="2"/>`
      + Array.from({ length: 8 }, (_, r) => `<rect x="${x + 6}" y="${22 + r * 30}" width="68" height="22" rx="2" fill="#1f2937"/><circle cx="${x + 14}" cy="${33 + r * 30}" r="2.6" fill="${(x + r) % 3 === 0 ? '#f59e0b' : '#4ade80'}"/><path d="M${x + 24} ${33 + r * 30}H${x + 64}" stroke="#475569" stroke-width="2" stroke-dasharray="4 3"/>`).join('')).join('')
    + '<rect width="280" height="280" fill="#020617" opacity="0.25"/>',
  bdsunset: grad('bgo', '#2e1065', '#be185d')
    + '<circle cx="140" cy="150" r="70" fill="#fde047"/><path d="M60 128H220M70 146H210M80 164H200M92 182H188" stroke="#be185d" stroke-width="7"/><rect y="188" width="280" height="92" fill="#1e1b4b"/>'
    + Array.from({ length: 8 }, (_, i) => `<path d="M${i * 40 - 20} 280L${140 + (i - 3.5) * 14} 188" stroke="#f0abfc99" stroke-width="2"/>`).join('')
    + [196, 212, 236, 268].map((y) => `<path d="M0 ${y}H280" stroke="#f0abfc88" stroke-width="2"/>`).join(''),
  // Glyph rain and its animation both live in the portrait backdrop group.
  bdmatrix: '<rect width="280" height="280" fill="#00110a"/>'
    + Array.from({ length: 14 }, (_, c) => Array.from({ length: 11 }, (_, r) => {
      const ch = '01ｱｲｳｴｵｶｷ'.charAt((c * 7 + r * 3) % 8);
      const op = Math.max(0.12, 1 - ((r + c * 3) % 11) * 0.1);
      return `<text x="${c * 20 + 4}" y="${r * 26 + 20}" ${mono} font-size="16" fill="${r === (c * 5) % 11 ? '#d1fae5' : '#22c55e'}" opacity="${op.toFixed(2)}">${ch}</text>`;
    }).join('')).join(''),
  bdcrt: '<rect width="280" height="280" fill="#04140d"/><defs><radialGradient id="bgcrt" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="#34d39955"/><stop offset="1" stop-color="#00000000"/></radialGradient></defs><rect width="280" height="280" fill="url(#bgcrt)"/>'
    + Array.from({ length: 70 }, (_, i) => `<rect y="${i * 4}" width="280" height="1.6" fill="#000" opacity="0.28"/>`).join('')
    + `<text x="16" y="36" ${mono} font-size="14" fill="#34d399aa">&gt; login: root_</text>`,
};

// These hats cannot be layered on top of a hairstyle that's already a head covering.
const HAIR_COVERINGS = new Set(['hijab', 'turban']);
const COVERING_HATS = new Set(['beanie', 'cap', 'bandana', 'hardhat', 'propeller', 'fedora', 'wizard', 'catears', 'tinfoil', 'winterhat1', 'winterhat2', 'winterhat3', 'winterhat4', 'beret', 'buckethat', 'gogglecap']);

export function isHeadgearHidden(hair: string, head: string): boolean {
  return HAIR_COVERINGS.has(hair) && COVERING_HATS.has(head);
}
