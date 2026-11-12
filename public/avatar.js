// Shared character drawing for host and phones. Avatar.svg({d, f, h, c, a, g}, px, tipsy) -> SVG string.
// d drink, f face, h hat, c hat color, a extra (worn on the face), g garnish (sits on the rim).
(() => {
const LINE = '#fff3d6', GLASS = 'rgba(207,227,255,.35)', INK = '#1a1033';

// Each drink: hat anchor (cx, top), hat scale (hs), face spot [x, y, scale, color], garnish spot on the rim g: [x, y], body svg
const DRINKS = [
  { name: 'Beer', g: [27, 43], cx: 47, top: 38, hs: 1.1, face: [47, 80, 1, INK], body: `
    <path d="M70,60 h8 a10,10 0 0 1 10,10 v16 a10,10 0 0 1 -10,10 h-8" fill="none" stroke="${LINE}" stroke-width="7"/>
    <rect x="22" y="46" width="50" height="66" rx="7" fill="#ffb627" stroke="${LINE}" stroke-width="3"/>
    <g fill="#fffaf0"><rect x="20" y="42" width="54" height="10" rx="5"/><circle cx="29" cy="44" r="8"/><circle cx="41" cy="41" r="9"/><circle cx="54" cy="42" r="8"/><circle cx="65" cy="44" r="8"/></g>` },
  { name: 'Red Wine', g: [31, 42], cx: 50, top: 40, hs: 1.1, face: [50, 66, .9, '#fff3d6'], body: `
    <ellipse cx="50" cy="111" rx="18" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="47" y="84" width="6" height="26" fill="${LINE}"/>
    <path d="M26,42 Q24,86 50,86 Q76,86 74,42 Z" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <path d="M27,56 Q28,84 50,84 Q72,84 73,56 Z" fill="#8e1b3b"/>` },
  { name: 'Martini', g: [25, 40], cx: 50, top: 40, hs: 1.2, face: [45, 53, .75, INK], body: `
    <ellipse cx="50" cy="111" rx="16" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="48" y="76" width="4" height="34" fill="${LINE}"/>
    <polygon points="16,40 84,40 50,78" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="23,45 77,45 50,73" fill="#d8efb0"/>
    <line x1="58" y1="62" x2="74" y2="32" stroke="#c9905a" stroke-width="2"/><circle cx="62" cy="55" r="5" fill="#6b8e23" stroke="${INK}" stroke-width="1.5"/>` },
  { name: 'Shot', g: [35, 60], cx: 50, top: 60, hs: .95, face: [50, 88, .85, INK], body: `
    <polygon points="30,60 70,60 66,112 34,112" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="32,70 68,70 65,104 35,104" fill="#d08a33"/>
    <rect x="34" y="104" width="32" height="7" fill="${LINE}" opacity=".6"/>` },
  { name: 'Bubbly', g: [40, 28], cx: 50, top: 28, hs: .85, face: [50, 62, .7, INK], body: `
    <ellipse cx="50" cy="111" rx="14" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="48" y="90" width="4" height="20" fill="${LINE}"/>
    <path d="M37,28 Q35,92 50,92 Q65,92 63,28 Z" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <path d="M38,42 Q37,90 50,90 Q63,90 62,42 Z" fill="#f7d774"/>
    <g fill="#fffaf0"><circle cx="44" cy="80" r="1.6"/><circle cx="55" cy="74" r="1.3"/><circle cx="47" cy="48" r="1.4"/><circle cx="56" cy="84" r="1.2"/></g>` },
  { name: 'Seltzer', g: [35, 34], cx: 50, top: 31, hs: 1, face: [50, 73, .95, INK], body: `
    <rect x="30" y="34" width="40" height="78" rx="6" fill="#e6e6ef" stroke="${LINE}" stroke-width="3"/>
    <rect x="30" y="50" width="40" height="46" fill="#5ee6b8"/>
    <ellipse cx="50" cy="35" rx="18" ry="3.5" fill="#bdbdcb"/><rect x="45" y="32" width="10" height="3" rx="1.5" fill="#8a8a99"/>` },
  { name: 'Sunrise', g: [57, 40], cx: 48, top: 40, hs: 1, face: [48, 82, .95, INK], body: `
    <line x1="58" y1="104" x2="76" y2="24" stroke="#ff4f8b" stroke-width="4" stroke-linecap="round"/>
    <rect x="28" y="40" width="40" height="72" rx="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <defs><linearGradient id="sunrise" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb627"/><stop offset="1" stop-color="#ff4f4f"/></linearGradient></defs>
    <rect x="31" y="52" width="34" height="57" rx="2" fill="url(#sunrise)"/>
    <path d="M22,48 a10,10 0 0 1 20,0 Z" fill="#9bd94b" stroke="${LINE}" stroke-width="2"/>` },
  { name: 'Water', g: [34, 44], cx: 50, top: 44, hs: 1, face: [50, 84, .95, INK], body: `
    <polygon points="29,44 71,44 66,112 34,112" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="31,58 69,58 65,109 35,109" fill="#9fd8ff"/>
    <g fill="#e8f6ff" stroke="#fff" stroke-width="1"><rect x="36" y="52" width="12" height="11" rx="2" transform="rotate(-12 42 57)"/><rect x="52" y="54" width="11" height="10" rx="2" transform="rotate(10 57 59)"/></g>` },
  { name: 'Margarita', g: [25, 48], cx: 50, top: 46, hs: 1.15, face: [50, 62, .75, INK], body: `
    <ellipse cx="50" cy="111" rx="17" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="48" y="80" width="4" height="30" fill="${LINE}"/>
    <path d="M17,48 H83 Q82,70 60,74 Q50,84 40,74 Q18,70 17,48 Z" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M21,53 H79 Q77,67 59,71 Q50,79 41,71 Q23,67 21,53 Z" fill="#b7e36a"/>
    <path d="M17,48 H83" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 5"/>` },
  { name: 'Old Fashioned', g: [30, 62], cx: 50, top: 62, hs: 1.15, face: [50, 91, .9, INK], body: `
    <rect x="25" y="62" width="50" height="50" rx="6" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="28" y="74" width="44" height="30" fill="#c9762a"/>
    <rect x="28" y="104" width="44" height="6" rx="2" fill="${LINE}" opacity=".6"/>
    <g fill="#f2ddb8" stroke="#fff" stroke-width="1" opacity=".85"><rect x="31" y="68" width="14" height="13" rx="2" transform="rotate(-10 38 74)"/><rect x="54" y="69" width="13" height="12" rx="2" transform="rotate(12 60 75)"/></g>` },
  { name: 'Espresso Martini', g: [25, 40], cx: 50, top: 40, hs: 1.2, face: [50, 57, .7, '#fff3d6'], body: `
    <ellipse cx="50" cy="111" rx="16" ry="4" fill="${GLASS}" stroke="${LINE}" stroke-width="3"/>
    <rect x="48" y="76" width="4" height="34" fill="${LINE}"/>
    <polygon points="16,40 84,40 50,78" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="23,45 77,45 50,73" fill="#3b2314"/>
    <polygon points="23,45 77,45 73,49 27,49" fill="#e9cfa3"/>
    <g fill="#3b2314"><ellipse cx="44" cy="47" rx="2.6" ry="1.5"/><ellipse cx="50" cy="46.5" rx="2.6" ry="1.5"/><ellipse cx="56" cy="47" rx="2.6" ry="1.5"/></g>` },
  { name: 'Boba', g: [36, 46], cx: 46, top: 36, hs: 1, face: [50, 76, .9, INK], body: `
    <rect x="57" y="8" width="8" height="52" rx="2" fill="#ff4f8b" stroke="${LINE}" stroke-width="2" transform="rotate(8 61 46)"/>
    <polygon points="29,46 71,46 66,112 34,112" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="31,56 69,56 65,109 35,109" fill="#d9a877"/>
    <g fill="#3b2314"><circle cx="40" cy="103" r="3.6"/><circle cx="49" cy="105" r="3.6"/><circle cx="58" cy="102" r="3.6"/><circle cx="44" cy="96" r="3.6"/><circle cx="54" cy="95" r="3.6"/><circle cx="61" cy="94" r="3"/></g>
    <path d="M28,46 Q30,34 50,34 Q70,34 72,46 Z" fill="${GLASS}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>` },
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

// Extras are worn on the face, drawn in the same space as FACES; k = the face's line color
const EXTRAS = [
  { name: 'None', svg: () => '' },
  { name: 'Specs', svg: k => `<g fill="rgba(255,255,255,.3)" stroke="${k}" stroke-width="1.8"><circle cx="-7" cy="-3" r="5.6"/><circle cx="7" cy="-3" r="5.6"/></g>
    <path d="M-1.4,-3 H1.4" stroke="${k}" stroke-width="1.8"/>` },
  { name: 'Mustache', svg: k => `<path d="M0,1.5 C-3,-1.5 -9,-1 -12,3.5 C-8,2 -4,4.5 0,2.5 C4,4.5 8,2 12,3.5 C9,-1 3,-1.5 0,1.5 Z" fill="${k}"/>` },
  { name: 'Bow Tie', svg: () => `<g fill="#ff4f8b" stroke="${LINE}" stroke-width="1.2" stroke-linejoin="round"><polygon points="-10,12 -10,22 0,17"/><polygon points="10,12 10,22 0,17"/><circle cx="0" cy="17" r="2.6"/></g>` },
  { name: 'Monocle', svg: () => `<circle cx="7" cy="-3" r="6" fill="rgba(255,255,255,.3)" stroke="#ffb627" stroke-width="2"/>
    <path d="M12,1 Q15,8 12,14" fill="none" stroke="#ffb627" stroke-width="1.4"/>` },
  { name: 'Bandage', svg: k => `<g transform="rotate(-28 9 6)"><rect x="3" y="3.5" width="12" height="5.5" rx="2.5" fill="#f2c9a0" stroke="${k}" stroke-width="1"/><rect x="7" y="3.5" width="4" height="5.5" fill="#e0a877"/></g>` },
];

// Garnishes sit on the rim: (0, 0) is the rim, negative y is up
const GARNISHES = [
  { name: 'None', svg: () => '' },
  { name: 'Lime', svg: () => `<g transform="rotate(-18)"><path d="M-10,2 A10,10 0 0 1 10,2 Z" fill="#6fae2c" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-7,1.5 A7,7 0 0 1 7,1.5 Z" fill="#d7f59a"/>
    <path d="M0,1.5 V-5 M0,1.5 L-4.5,-3.5 M0,1.5 L4.5,-3.5" stroke="#6fae2c" stroke-width="1"/></g>` },
  { name: 'Orange', svg: () => `<g transform="rotate(-18)"><path d="M-10,2 A10,10 0 0 1 10,2 Z" fill="#ff8a1f" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-7,1.5 A7,7 0 0 1 7,1.5 Z" fill="#ffd29a"/>
    <path d="M0,1.5 V-5 M0,1.5 L-4.5,-3.5 M0,1.5 L4.5,-3.5" stroke="#ff8a1f" stroke-width="1"/></g>` },
  { name: 'Umbrella', svg: () => `<g transform="rotate(-16)"><path d="M0,7 V-22" stroke="#c9905a" stroke-width="2" stroke-linecap="round"/>
    <path d="M-15,-17 Q0,-36 15,-17 Q7.5,-21 0,-17 Q-7.5,-21 -15,-17 Z" fill="#ff4f8b" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M0,-17 V-27 M-7.5,-19 L-4,-27 M7.5,-19 L4,-27" stroke="#fff" stroke-width="1" opacity=".7"/></g>` },
  { name: 'Cherry', svg: () => `<path d="M0,-4 Q1,-14 8,-17" fill="none" stroke="#6fae2c" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="0" cy="-2" r="6" fill="#e0263c" stroke="${LINE}" stroke-width="1.5"/><circle cx="-2" cy="-4" r="1.6" fill="#fff" opacity=".7"/>` },
  { name: 'Straw', svg: () => `<g transform="rotate(-14)"><rect x="-3" y="-30" width="6" height="37" rx="2" fill="#fff" stroke="${LINE}" stroke-width="1.2"/>
    <path d="M-3,-24 L3,-20 M-3,-16 L3,-12 M-3,-8 L3,-4 M-3,0 L3,4" stroke="#4fb3ff" stroke-width="2.4"/></g>` },
];

const PARTS = { d: DRINKS, f: FACES, h: HATS, c: COLORS, a: EXTRAS, g: GARNISHES };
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
// How tipsy a character looks, from their sips so far: 0 sober, 1 blushing, 2 hat slipping, 3 hiccups
const tipsy = sips => sips >= 10 ? 3 : sips >= 6 ? 2 : sips >= 3 ? 1 : 0;

function svg(a, px = 120, lvl = 0) {
  a = fix(a);
  const d = DRINKS[a.d], [fx, fy, fs, fk] = d.face, [gx, gy] = d.g;
  const blush = lvl ? [-11, 11].map(x => `<ellipse cx="${x}" cy="4" rx="${3.5 + lvl}" ry="${2.5 + lvl * .6}" fill="#ff4f8b" opacity="${.35 + lvl * .12}"/>`).join('') : '';
  const hic = lvl < 2 ? '' : `<g fill="none" stroke="${LINE}" stroke-width="1.6" opacity=".85"><circle cx="${d.cx + 26}" cy="${d.top - 2}" r="3"/><circle cx="${d.cx + 33}" cy="${d.top - 13}" r="4.5"/>
    ${lvl > 2 ? `<circle cx="${d.cx + 27}" cy="${d.top - 26}" r="6"/>` : ''}</g>`;
  // The wobble (class tipsy2 / tipsy3) is animated by the page's CSS; on the TV canvas, drawGuy sways instead
  return `<svg ${lvl > 1 ? `class="tipsy${lvl}" ` : ''}viewBox="0 -12 100 130" width="${px}" height="${Math.round(px * 1.3)}" xmlns="http://www.w3.org/2000/svg" style="overflow:visible">
    ${d.body}
    <g transform="translate(${gx} ${gy}) scale(${d.hs})">${GARNISHES[a.g].svg()}</g>
    <g transform="translate(${fx} ${fy}) scale(${fs})">${blush}${FACES[a.f].svg(fk)}${EXTRAS[a.a].svg(fk)}</g>
    <g transform="translate(${d.cx} ${d.top}) rotate(${[0, 0, 13, 26][lvl]}) scale(${d.hs})">${HATS[a.h].svg(COLORS[a.c].v)}</g>
    ${hic}
  </svg>`;
}

window.Avatar = { PARTS, fix, random, svg, tipsy };
})();
