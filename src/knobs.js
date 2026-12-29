// The things your thumbs hold on a phone, drawn like the real ones: a stitched steering wheel, drilled pedals, a dash
// clock for speed, push buttons with lit symbols, and a mason jar that empties as you squirt it.
const P = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  l: '<path d="M15 5l-8 7 8 7z" fill="currentColor"/>',
  r: '<path d="M9 5l8 7-8 7z" fill="currentColor"/>',
  jump: '<path d="M12 19V6M6 11l6-6 6 6"/>',
  up: '<path d="M12 19V6M6 11l6-6 6 6"/>',
  dn: '<path d="M12 5v13M6 13l6 6 6-6"/>',
  view: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.4"/>',
  snap: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.4"/>',
  call: '<path d="M4 16v-3l2.4-5h11.2L20 13v3zM4 13h16"/><path d="M6.5 16v2M17.5 16v2"/>',
  out: '<path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4"/>',
  land: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M3.8 11l6.2.6M20.2 11l-6.2.6M12 14v6.3"/>',
  tilt: '<rect x="8" y="4.5" width="8" height="14" rx="1.8" transform="rotate(24 12 12)"/><path d="M3 9a9 9 0 0 1 3-4.5M21 15a9 9 0 0 1-3 4.5"/>',
  hand: '<circle cx="12" cy="12" r="6"/><path d="M12 9v3.5M12 15v.1M4.6 5.5a10 10 0 0 0 0 13M19.4 5.5a10 10 0 0 1 0 13"/>',
  wheel: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3"/>',
  flaps: '<path d="M3 9c5-3 9-3 13 0l-3 2.5C9 11 6 10.5 3 9zM15 11.5l5 6.5"/>',
  gear: '<circle cx="12" cy="17" r="4"/><path d="M12 13V4M7 4h10"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  gps: '<path d="M12 3l7 17-7-4-7 4z"/>',
  plane: '<path d="M21 3L3 10.5l6.5 3L12.5 20z"/><path d="M9.5 13.5L21 3"/>',
  drone:
    '<path d="M9 10h6v4H9zM9 10L6 7M15 10l3-3M9 14l-3 3M15 14l3 3"/><circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/>',
  sky: '<path d="M3 13l9-4 9 4-9 4z"/><path d="M3 17l9 4 9-4M12 2v5M9.5 4.5L12 2l2.5 2.5"/>',
  face: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1 1.5 2.2 2 3.5 2s2.5-.5 3.5-2M9 9.5v.1M15 9.5v.1"/>',
  book: '<path d="M12 6c-2-1.5-5-2-8-1.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v13.5"/>',
  radio:
    '<rect x="3" y="8" width="18" height="12" rx="2"/><circle cx="8.5" cy="14" r="2.5"/><path d="M14.5 12h3.5M14.5 16h3.5M6 8l10-5"/>',
  sun: '<circle cx="8.5" cy="8.5" r="3"/><path d="M8.5 2v1M2 8.5h1M4 4l.7.7M13 4l-.7.7"/><path d="M10 19.5h7.5a3.3 3.3 0 0 0 .2-6.6 4.8 4.8 0 0 0-9-.7A3.7 3.7 0 0 0 10 19.5z" fill="#1c1016"/>',
  loud: '<path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  fast: '<path d="M5 6l6 6-6 6M13 6l6 6-6 6"/>',
  tea: '<path d="M7 8h10l-1 12H8zM6 5h12v3H6zM8 13h8"/>',
  away: '<path d="M7 8h10l-1 12H8zM6 5h12v3H6zM3 3l18 18"/>',
};
export const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;

// leather, azalea thread, three brushed spokes, the horn in the middle
export const WHEEL = `<svg viewBox="0 0 200 200" aria-hidden="true"><defs>
<radialGradient id="kR" gradientUnits="userSpaceOnUse" cx="100" cy="100" r="98"><stop offset=".74" stop-color="#1a0d12"/><stop offset=".82" stop-color="#5b3230"/><stop offset=".88" stop-color="#7d4a3e"/><stop offset=".95" stop-color="#452522"/><stop offset="1" stop-color="#140a0d"/></radialGradient>
<linearGradient id="kM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f1ee"/><stop offset=".45" stop-color="#a9a5a8"/><stop offset=".55" stop-color="#7d797e"/><stop offset="1" stop-color="#c9c5c6"/></linearGradient>
<radialGradient id="kH" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#5a3b42"/><stop offset=".6" stop-color="#2c161d"/><stop offset="1" stop-color="#160a0f"/></radialGradient></defs>
<g id="kT"><path d="M22 92Q60 86 76 92L76 112Q56 112 23 110ZM178 92Q140 86 124 92L124 112Q144 112 177 110ZM89 122L111 122Q110 150 114 180L86 180Q90 150 89 122Z" fill="url(#kM)" stroke="#2a1a20" stroke-width="1.5"/>
<g fill="#2a1a20"><circle cx="38" cy="100" r="4.5"/><circle cx="53" cy="100.5" r="4"/><circle cx="162" cy="100" r="4.5"/><circle cx="147" cy="100.5" r="4"/><circle cx="100" cy="160" r="4.5"/><circle cx="100" cy="146" r="4"/></g>
<circle cx="100" cy="100" r="85" fill="none" stroke="url(#kR)" stroke-width="25"/>
<circle cx="100" cy="100" r="76.5" fill="none" stroke="#ff4f9e" stroke-width="2" stroke-dasharray="5.5 3.5" opacity=".9"/>
<path d="M95 4h10v23H95z" fill="#ff4f9e"/>
<circle cx="100" cy="102" r="31" fill="url(#kH)" stroke="#8d8890" stroke-width="3"/>
<g fill="#ff4f9e" transform="translate(100 102)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-10" rx="6.5" ry="9.5" transform="rotate(${a})"/>`).join('')}</g><circle cx="100" cy="102" r="3.6" fill="#ffd9a8"/></g>
<path d="M32 56A80 80 0 0 1 104 15" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".2"/></svg>`;

const tick = (v, top) => -130 + (260 * v) / top;
export const CLOCK = (() => {
  let s = '';
  for (let v = 0; v <= 120; v += 10)
    s += `<path d="M50 9v${v % 20 ? 5 : 9}" stroke="#2b1330" stroke-width="${v % 20 ? 1.5 : 2.6}" transform="rotate(${tick(v, 120)} 50 50)"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="kC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#8f8a90"/><stop offset="1" stop-color="#e6e2e2"/></linearGradient><radialGradient id="kF" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#fff8ee"/><stop offset="1" stop-color="#ead8c0"/></radialGradient></defs><circle cx="50" cy="50" r="49" fill="url(#kC)"/><circle cx="50" cy="50" r="44.5" fill="url(#kF)" stroke="#2b1330"/>${s}<text id="kN" x="50" y="82" text-anchor="middle" font-size="23" font-weight="800" fill="#2b1330">0</text><g id="kA" transform="rotate(-130 50 50)"><path d="M48 58L49.2 14h1.6L52 58z" fill="#e0246f"/></g><circle cx="50" cy="50" r="6" fill="#2b1330"/><path d="M14 40A38 38 0 0 1 62 13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/></svg>`;
})();
export const needle = (mph) => tick(Math.min(126, mph), 120);

export const JAR = `<svg viewBox="0 0 60 76" aria-hidden="true"><defs><linearGradient id="kJ" x1="0" x2="1"><stop offset="0" stop-color="#6e2c06"/><stop offset=".35" stop-color="#c8641a"/><stop offset=".7" stop-color="#a0480d"/><stop offset="1" stop-color="#5a2205"/></linearGradient><linearGradient id="kL" x1="0" x2="1"><stop offset="0" stop-color="#9a6a1d"/><stop offset=".3" stop-color="#f8dc8e"/><stop offset=".6" stop-color="#d9a441"/><stop offset="1" stop-color="#7c5212"/></linearGradient><clipPath id="kP"><path d="M10 22Q6 26 6 32V64Q6 73 15 73H45Q54 73 54 64V32Q54 26 50 22Z"/></clipPath></defs>
<g clip-path="url(#kP)"><path d="M0 0H60V76H0z" fill="#fff" opacity=".16"/><g id="kV"><path d="M0 20Q15 17 30 20T60 20V100H0Z" fill="url(#kJ)"/><path d="M0 20Q15 17 30 20T60 20V23Q45 20 30 23T0 23Z" fill="#f3a65a" opacity=".8"/><g fill="#fff" opacity=".5"><rect x="14" y="22" width="13" height="12" rx="2.5" transform="rotate(-14 20 28)"/><rect x="32" y="25" width="12" height="12" rx="2.5" transform="rotate(18 38 31)"/></g></g></g>
<path d="M10 22Q6 26 6 32V64Q6 73 15 73H45Q54 73 54 64V32Q54 26 50 22Z" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.5"/><path d="M13 32V60" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>
<rect x="8" y="8" width="44" height="13" rx="3" fill="url(#kL)"/><path d="M8 13H52M8 17H52" stroke="#7c5212" stroke-opacity=".5"/><rect x="22" y="1" width="16" height="8" rx="2" fill="#1fb5ad"/></svg>`;
