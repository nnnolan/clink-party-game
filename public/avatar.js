// Shared character drawing for host and phones. Avatar.svg({d, f, h, c}, px) -> SVG string.
(() => {
const LINE = '#fff3d6', GLASS = 'rgba(207,227,255,.35)', INK = '#1a1033';

// Each drink: hat anchor (cx, top), hat scale (hs), face spot [x, y, scale, color], body svg
const DRINKS = [
  { name: 'Beer', cx: 47, top: 38, hs: 1.1, face: [47, 80, 1, INK], body: `
    <path d="M70,60 h8 a10,10 0 0 1 10,10 v16 a10,10 0 0 1 -10,10 h-8" fill="none" stroke="${LINE}" stroke-width="7"/>
    <rect x="22" y="46" width="50" height="66" rx="7" fill="#ffb627" stroke="${LINE}" stroke-width="3"/>
    <g fill="#fffaf0"><rect x="20" y="42" width="54" height="10" rx="5"/><circle cx="29" cy="44" r="8"/><circle cx="41" cy="41" r="9"/><circle cx="54" cy="42" r="8"/><circle cx="65" cy="44" r="8"/></g>` },
  { name: 'Red Wine', cx: 50, top: 40, hs: 1.1, face: [50, 66, .9, '#fff3d6'], body: `
    <ellipse cx="50" cy="111" rx="18" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="47" y="84" width="6" height="26" fill="${LINE}"/>
    <path d="M26,42 Q24,86 50,86 Q76,86 74,42 Z" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <path d="M27,56 Q28,84 50,84 Q72,84 73,56 Z" fill="#8e1b3b"/>` },
  { name: 'Martini', cx: 50, top: 40, hs: 1.2, face: [45, 53, .75, INK], body: `
    <ellipse cx="50" cy="111" rx="16" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="48" y="76" width="4" height="34" fill="${LINE}"/>
    <polygon points="16,40 84,40 50,78" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="23,45 77,45 50,73" fill="#d8efb0"/>
    <line x1="58" y1="62" x2="74" y2="32" stroke="#c9905a" stroke-width="2"/><circle cx="62" cy="55" r="5" fill="#6b8e23" stroke="${INK}" stroke-width="1.5"/>` },
  { name: 'Shot', cx: 50, top: 60, hs: .95, face: [50, 88, .85, INK], body: `
    <polygon points="30,60 70,60 66,112 34,112" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="32,70 68,70 65,104 35,104" fill="#d08a33"/>
    <rect x="34" y="104" width="32" height="7" fill="${LINE}" opacity=".6"/>` },
  { name: 'Bubbly', cx: 50, top: 28, hs: .85, face: [50, 62, .7, INK], body: `
    <ellipse cx="50" cy="111" rx="14" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="48" y="90" width="4" height="20" fill="${LINE}"/>
    <path d="M37,28 Q35,92 50,92 Q65,92 63,28 Z" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <path d="M38,42 Q37,90 50,90 Q63,90 62,42 Z" fill="#f7d774"/>
    <g fill="#fffaf0"><circle cx="44" cy="80" r="1.6"/><circle cx="55" cy="74" r="1.3"/><circle cx="47" cy="48" r="1.4"/><circle cx="56" cy="84" r="1.2"/></g>` },
  { name: 'Seltzer', cx: 50, top: 31, hs: 1, face: [50, 73, .95, INK], body: `
    <rect x="30" y="34" width="40" height="78" rx="6" fill="#e6e6ef" stroke="${LINE}" stroke-width="3"/>
    <rect x="30" y="50" width="40" height="46" fill="#5ee6b8"/>
    <ellipse cx="50" cy="35" rx="18" ry="3.5" fill="#bdbdcb"/><rect x="45" y="32" width="10" height="3" rx="1.5" fill="#8a8a99"/>` },
  { name: 'Sunrise', cx: 48, top: 40, hs: 1, face: [48, 82, .95, INK], body: `
    <line x1="58" y1="104" x2="76" y2="24" stroke="#ff4f8b" stroke-width="4" stroke-linecap="round"/>
    <rect x="28" y="40" width="40" height="72" rx="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <defs><linearGradient id="sunrise" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb627"/><stop offset="1" stop-color="#ff4f4f"/></linearGradient></defs>
    <rect x="31" y="52" width="34" height="57" rx="2" fill="url(#sunrise)"/>
    <path d="M22,48 a10,10 0 0 1 20,0 Z" fill="#9bd94b" stroke="${LINE}" stroke-width="2"/>` },
  { name: 'Water', cx: 50, top: 44, hs: 1, face: [50, 84, .95, INK], body: `
    <polygon points="29,44 71,44 66,112 34,112" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="31,58 69,58 65,109 35,109" fill="#9fd8ff"/>
    <g fill="#e8f6ff" stroke="#fff" stroke-width="1"><rect x="36" y="52" width="12" height="11" rx="2" transform="rotate(-12 42 57)"/><rect x="52" y="54" width="11" height="10" rx="2" transform="rotate(10 57 59)"/></g>` },
];

// Hats are drawn with the brim centered at (0, 0), going up into negative y
const HATS = [
  { name: 'None', svg: () => '' },
  { name: 'Party', svg: c => `<polygon points="-14,0 14,0 0,-32" fill="${c}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-9,-10 L9,-10 M-5,-20 L5,-20" stroke="#fff" stroke-width="3" opacity=".7"/><circle cx="0" cy="-33" r="4.5" fill="#fff"/>` },
  { name: 'Top Hat', svg: c => `<rect x="-21" y="-5" width="42" height="5" rx="2" fill="${c}" stroke="${LINE}" stroke-width="2"/>
    <rect x="-13" y="-32" width="26" height="28" rx="2" fill="${c}" stroke="${LINE}" stroke-width="2"/><rect x="-13" y="-12" width="26" height="5" fill="#fff" opacity=".6"/>` },
  { name: 'Crown', svg: c => `<polygon points="-16,0 16,0 17,-20 8,-10 0,-24 -8,-10 -17,-20" fill="${c}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="0" cy="-5" r="3" fill="#ff4f8b"/><circle cx="-9" cy="-4" r="2" fill="#4fb3ff"/><circle cx="9" cy="-4" r="2" fill="#4fb3ff"/>` },
  { name: 'Cowboy', svg: c => `<path d="M-12,-2 C-14,-22 -5,-24 0,-18 C5,-24 14,-22 12,-2 Z" fill="${c}" stroke="${LINE}" stroke-width="2"/>
    <path d="M-28,-6 Q-20,4 0,2 Q20,4 28,-6 Q20,-1 0,-3 Q-20,-1 -28,-6 Z" fill="${c}" stroke="${LINE}" stroke-width="2"/>` },
  { name: 'Beanie', svg: c => `<path d="M-17,-3 A17,17 0 0 1 17,-3 Z" fill="${c}" stroke="${LINE}" stroke-width="2"/>
    <rect x="-18" y="-6" width="36" height="7" rx="3" fill="${c}" stroke="${LINE}" stroke-width="2"/><circle cx="0" cy="-21" r="5" fill="#fff"/>` },
  { name: 'Propeller', svg: c => `<path d="M-15,0 A15,15 0 0 1 15,0 Z" fill="${c}" stroke="${LINE}" stroke-width="2"/>
    <rect x="-1.5" y="-21" width="3" height="7" fill="${LINE}"/><ellipse cx="-8" cy="-22" rx="8" ry="2.5" fill="#ff4f8b"/><ellipse cx="8" cy="-22" rx="8" ry="2.5" fill="#4fb3ff"/>` },
  { name: 'Halo', svg: c => `<ellipse cx="0" cy="-14" rx="15" ry="4" fill="none" stroke="${LINE}" stroke-width="6"/>
    <ellipse cx="0" cy="-14" rx="15" ry="4" fill="none" stroke="${c}" stroke-width="3"/>` },
];

const COLORS = [
  { name: 'Pink', v: '#ff4f8b' }, { name: 'Gold', v: '#ffb627' }, { name: 'Mint', v: '#5ee6b8' }, { name: 'Sky', v: '#4fb3ff' },
  { name: 'Grape', v: '#a06bff' }, { name: 'Red', v: '#ff5a4f' }, { name: 'White', v: '#f4f4f4' }, { name: 'Black', v: '#2a2a2a' },
];

// Faces are centered at (0, 0); k = stroke/fill color
const FACES = [
  { name: 'Happy', svg: k => `<circle cx="-7" cy="-3" r="2.6" fill="${k}"/><circle cx="7" cy="-3" r="2.6" fill="${k}"/>
    <path d="M-6,4 Q0,10 6,4" fill="none" stroke="${k}" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="-12" cy="4" r="3" fill="#ff4f8b" opacity=".5"/><circle cx="12" cy="4" r="3" fill="#ff4f8b" opacity=".5"/>` },
  { name: 'Cool', svg: k => `<rect x="-14" y="-8" width="12" height="8" rx="3" fill="#111"/><rect x="2" y="-8" width="12" height="8" rx="3" fill="#111"/>
    <path d="M-2,-5 H2" stroke="#111" stroke-width="2"/><path d="M-3,6 Q2,9 7,4" fill="none" stroke="${k}" stroke-width="2.5" stroke-linecap="round"/>` },
  { name: 'Wink', svg: k => `<circle cx="-7" cy="-3" r="2.6" fill="${k}"/><path d="M4,-3 Q7,-6 10,-3" fill="none" stroke="${k}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M-6,4 Q0,10 6,4" fill="none" stroke="${k}" stroke-width="2.5" stroke-linecap="round"/><path d="M1,7 Q3,11 5,6" fill="#ff4f8b"/>` },
  { name: 'Shook', svg: k => `<circle cx="-7" cy="-4" r="3.2" fill="${k}"/><circle cx="7" cy="-4" r="3.2" fill="${k}"/><ellipse cx="0" cy="7" rx="3" ry="4" fill="${k}"/>` },
  { name: 'Sleepy', svg: k => `<path d="M-10,-3 Q-7,0 -4,-3 M4,-3 Q7,0 10,-3" fill="none" stroke="${k}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M-3,6 H3" stroke="${k}" stroke-width="2.5" stroke-linecap="round"/><text x="12" y="-8" font-size="9" font-weight="bold" fill="${k}">z</text>` },
  { name: 'Grin', svg: k => `<path d="M-10,-2 L-7,-5 L-4,-2 M4,-2 L7,-5 L10,-2" fill="none" stroke="${k}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M-8,3 Q0,14 8,3 Z" fill="${k}"/>` },
];

const PARTS = { d: DRINKS, f: FACES, h: HATS, c: COLORS };
const wrap = (n, len) => ((Math.floor(Number(n) || 0) % len) + len) % len;

// Clean up any avatar object (from a phone, storage, etc.) into valid indexes
function fix(a) {
  a = a || {};
  const out = {};
  for (const k in PARTS) out[k] = wrap(a[k], PARTS[k].length);
  return out;
}
function random() {
  const out = {};
  for (const k in PARTS) out[k] = Math.floor(Math.random() * PARTS[k].length);
  return out;
}
function svg(a, px = 120) {
  a = fix(a);
  const d = DRINKS[a.d], [fx, fy, fs, fk] = d.face;
  return `<svg viewBox="0 -12 100 130" width="${px}" height="${Math.round(px * 1.3)}" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
    ${d.body}
    <g transform="translate(${fx} ${fy}) scale(${fs})">${FACES[a.f].svg(fk)}</g>
    <g transform="translate(${d.cx} ${d.top}) scale(${d.hs})">${HATS[a.h].svg(COLORS[a.c].v)}</g>
  </svg>`;
}

window.Avatar = { PARTS, fix, random, svg };
})();
