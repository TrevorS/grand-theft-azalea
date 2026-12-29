// The Peach: a phone that does things. Rides, stays, a crab who knows the city, planes, the night sky, music, money and messages.
import { HUES } from './music.js';
import { rumble } from './feel.js';
import { SPOTS } from './trips.js';
const { min, max, hypot, round, floor, random, abs } = Math,
  esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  usd = (n) => '$' + Number(n).toFixed(2),
  pick = (a) => a[(random() * a.length) | 0];

const G = (d, o = '') => `<svg viewBox="0 0 48 48" aria-hidden="true" ${o}>${d}</svg>`;
// id, name, tile colours, drawing
const APPS = [
  [
    'ride',
    'Goober',
    '#ffcb3d,#ffb02e',
    '<path d="M14 15c6-1 7 2.5 10.5 2.5S30 13 36 14.5c7 1.7 9 9 5.5 13.5-3.5 4.5-9 4-12 2.5-3-1.5-5-1.2-8 .3C16 33.5 8 32.5 6 26 4.2 20 8 16 14 15Z" fill="#e0a552"/><path d="M12 19.5l5 5m-7 0l5 4m2-10l4 5m9-5l5 5m-7 0l4 4m2-10l4 5" stroke="#a8702b" stroke-width="1.8" stroke-linecap="round"/><circle cx="15" cy="34" r="5" fill="#2b1330"/><circle cx="33" cy="34" r="5" fill="#2b1330"/><circle cx="15" cy="34" r="1.8" fill="#fff"/><circle cx="33" cy="34" r="1.8" fill="#fff"/>',
  ],
  [
    'stay',
    'Y’allBnB',
    '#bfe6e0,#7cc6bf',
    '<path d="M8 25 24 11l16 14" fill="none" stroke="#0f3b3e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 25v13h24V25" fill="#fff"/><path d="M24 35c-7-5-6-10-2.5-10 1.5 0 2.5 1.5 2.5 1.5S25 25 26.5 25C30 25 31 30 24 35Z" fill="#d8434f"/>',
  ],
  [
    'crab',
    'Clawd',
    '#f0e6d6,#e6cdb0',
    '<ellipse cx="24" cy="28" rx="11" ry="8" fill="#2f6f9f"/><path d="M14 24c-6-1-8-6-6-11 2 3 4 3 6 1-1 4 0 6 3 8m17 2c6-1 8-6 6-11-2 3-4 3-6 1 1 4 0 6-3 8" fill="#2f6f9f"/><path d="M13 32l-5 3m6 1-4 5m25-9 5 3m-6 1 4 5" stroke="#2f6f9f" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="25" r="2" fill="#fff"/><circle cx="28" cy="25" r="2" fill="#fff"/><path d="M20 31q4 3 8 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>',
  ],
  [
    'fly',
    'Wingit',
    '#2a7fc0,#7cc4ea',
    '<path d="M7 27 41 10 32 40l-8-11-9 6 2-9Z" fill="#fff"/><path d="M41 10 24 29v9l4-6" fill="#cfe6f5"/>',
  ],
  [
    'maps',
    'Maps',
    '#f3efe4,#d9e6cf',
    '<path d="M6 34 42 12" stroke="#f1b73f" stroke-width="7"/><path d="M14 6v36" stroke="#fff" stroke-width="6"/><path d="M30 14c-5 0-8 3.6-8 8 0 6 8 14 8 14s8-8 8-14c0-4.4-3-8-8-8Z" fill="#d11e78"/><circle cx="30" cy="22" r="3" fill="#fff"/>',
  ],
  [
    'msg',
    'Messages',
    '#3f9b57,#77c97a',
    '<path d="M24 9c-9.5 0-17 6-17 13.5 0 4.5 2.7 8.4 7 10.9L12 40l8-4.3c1.3.2 2.6.3 4 .3 9.5 0 17-6 17-13.5S33.5 9 24 9Z" fill="#fff"/>',
  ],
  [
    'music',
    'Radio',
    '#26203b,#7a3b8f',
    '<path d="M18 33V13l18-4v20" fill="none" stroke="#fff" stroke-width="3.6"/><ellipse cx="14" cy="34" rx="5" ry="4" fill="#ff8fc7"/><ellipse cx="32" cy="30" rx="5" ry="4" fill="#ff8fc7"/>',
  ],
  [
    'cam',
    'Camera',
    '#8d8f93,#c9cbce',
    '<path d="M8 16h8l3-5h10l3 5h8v22H8Z" fill="#2a2b2f"/><circle cx="24" cy="26" r="7.5" fill="#7ab8d8"/><circle cx="24" cy="26" r="3.5" fill="#1d3a4c"/>',
  ],
  [
    'pics',
    'Photos',
    '#fdf6ea,#f1dfc4',
    '<rect x="8" y="12" width="28" height="22" rx="3" fill="#fff" stroke="#c9b79a" stroke-width="2" transform="rotate(-8 22 23)"/><rect x="13" y="15" width="28" height="22" rx="3" fill="#7ec3dd"/><path d="M13 34l9-10 7 7 4-4 8 8a2 2 0 0 1-2 2H16a3 3 0 0 1-3-3Z" fill="#4d8a5b"/><circle cx="33" cy="21" r="3" fill="#ffd34d"/>',
  ],
  [
    'zod',
    'Stargrits',
    '#4a2378,#c2549a',
    '<path d="M31 32a13 13 0 1 1-5-22 11 11 0 0 0 5 22Z" fill="#ffe9b8"/><path d="M34 12l1.8 5.2L41 19l-5.2 1.8L34 26l-1.8-5.2L27 19l5.2-1.8Z" fill="#fff"/><circle cx="38" cy="33" r="1.8" fill="#ffc9e4"/><circle cx="30" cy="38" r="1.3" fill="#fff"/>',
  ],
  [
    'sky',
    'Night Sky',
    '#0c1230,#27346e',
    '<circle cx="18" cy="28" r="7" fill="#e9c98f"/><ellipse cx="18" cy="28" rx="13" ry="3.6" fill="none" stroke="#f4e2bd" stroke-width="2" transform="rotate(-18 18 28)"/><path d="M35 9l1.6 4.4L41 15l-4.4 1.6L35 21l-1.6-4.4L29 15l4.4-1.6Z" fill="#fff"/><circle cx="37" cy="32" r="1.5" fill="#fff"/><circle cx="12" cy="12" r="1.5" fill="#fff"/>',
  ],
  [
    'wx',
    'Weather',
    '#3b82c4,#8fd0ef',
    '<circle cx="19" cy="19" r="8" fill="#ffd34d"/><path d="M17 36a7 7 0 0 1 1-14 9 9 0 0 1 17 3 5.6 5.6 0 0 1 0 11Z" fill="#fff"/>',
  ],
  [
    'cash',
    'Wallet',
    '#1d1f22,#3c4147',
    '<rect x="8" y="12" width="32" height="24" rx="4" fill="#69b36f"/><rect x="8" y="18" width="32" height="18" rx="3" fill="#e2a33c"/><rect x="8" y="24" width="32" height="12" rx="3" fill="#d8434f"/><circle cx="33" cy="30" r="2.5" fill="#fff"/>',
  ],
  [
    'set',
    'Settings',
    '#5a5f66,#9aa0a8',
    '<path d="M24 16a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z" fill="none" stroke="#fff" stroke-width="4"/><path d="M24 7v6m0 22v6M7 24h6m22 0h6M12 12l4 4m16 16 4 4m0-24-4 4M16 32l-4 4" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>',
  ],
];
// ---------------------------------------------------------------- Stargrits: astrology from the game's own planets
const T = '\uFE0E',
  SIGN = [
    ['Aries', '♈', 'Mar 21 to Apr 19'],
    ['Taurus', '♉', 'Apr 20 to May 20'],
    ['Gemini', '♊', 'May 21 to Jun 20'],
    ['Cancer', '♋', 'Jun 21 to Jul 22'],
    ['Leo', '♌', 'Jul 23 to Aug 22'],
    ['Virgo', '♍', 'Aug 23 to Sep 22'],
    ['Libra', '♎', 'Sep 23 to Oct 22'],
    ['Scorpio', '♏', 'Oct 23 to Nov 21'],
    ['Sagittarius', '♐', 'Nov 22 to Dec 21'],
    ['Capricorn', '♑', 'Dec 22 to Jan 19'],
    ['Aquarius', '♒', 'Jan 20 to Feb 18'],
    ['Pisces', '♓', 'Feb 19 to Mar 20'],
  ],
  PGL = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Rising: '↑' },
  // what the Moon stirs up in each house, counted from your sign
  HOUSE = [
    'Wear the good shirt and walk down Bull Street. Somebody will notice.',
    'Your cousin wants to split a boat. Do not split a boat.',
    'Your aunt’s going to call. Answer, it’s good news for once.',
    'The sink is trying to tell you something. Stay home and listen.',
    'Get the table outside. Bring bug spray and don’t mention it.',
    'The tag office is empty today. Go now.',
    'Somebody owes you an apology and a casserole dish.',
    'A parking ticket from 2019 finds you. Pay it and move on.',
    'Go to Tybee before nine or don’t go at all.',
    'Your boss saw you at the parade. Your boss was also at the parade.',
    'There’s a cooler in somebody’s truck with your name on it.',
    'Go to bed. The music on Congress Street will be there tomorrow.',
  ],
  VEN = [
    'bold',
    'slow',
    'chatty',
    'homesick',
    'loud',
    'picky',
    'charming',
    'all or nothing',
    'restless',
    'serious',
    'a little strange',
    'soft',
  ],
  MAR = [
    'Mars says act today.',
    'Mars says take your time.',
    'Mars says don’t send that text.',
    'Mars says let the small stuff go.',
    'Mars says go first.',
    'Mars says make a list.',
    'Mars says let the other car go.',
    'Mars says bring it up.',
    'Mars says book it.',
    'Mars says take the stairs.',
    'Mars says try the other route.',
    'Mars says wait a day.',
  ],
  AVOID = [
    'cobblestones in those shoes',
    'the middle lane on Abercorn',
    'a third praline',
    'the 5 pm drawbridge',
    'the outlet mall',
    'the noon tour groups',
    'the shortcut',
    'parallel parking on Broughton',
  ],
  SQ = [
    'Chippewa Square',
    'Madison Square',
    'Monterey Square',
    'Lafayette Square',
    'Troup Square',
    'Pulaski Square',
    'Johnson Square',
    'Oglethorpe Square',
    'Columbia Square',
    'Whitefield Square',
  ],
  sg = (lon) => floor(lon / 30) % 12,
  dg = (lon) => floor(lon % 30) + '° ' + SIGN[sg(lon)][0],
  nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || floor(n / 10) === 1 ? 0 : n % 10] || 'th');
const TONES = ['Front Porch', 'Marsh Hen', 'Boss Crab', 'Trolley Bell', 'Two Shrimp', 'Tybee Light', 'Old Phone', 'One Cicada'];
const WALLS = [
  ['River sunset', 'linear-gradient(#5b3a6e,#c95f7c 45%,#f6b06a 66%,#7b4a5c 67%,#2c2238)'],
  [
    'Azalea',
    'radial-gradient(circle at 20% 15%,#ff8fc7 0 9%,#0000 10%),radial-gradient(circle at 80% 28%,#ff5fae 0 13%,#0000 14%),radial-gradient(circle at 34% 58%,#ffc0dc 0 11%,#0000 12%),radial-gradient(circle at 74% 78%,#ff8fc7 0 16%,#0000 17%),#d11e78',
  ],
  ['Marsh', 'linear-gradient(#a9d8ea,#e9f0cf 48%,#b8b85c 49%,#6f7f3a 78%,#3d5a63 79%)'],
  ['Peach', 'radial-gradient(circle at 50% 38%,#ffd9b0,#ff9f7a 55%,#e0596b)'],
  [
    'Night over Tybee',
    'radial-gradient(2px 2px at 20% 22%,#fff,#0000),radial-gradient(1.5px 1.5px at 62% 12%,#fff,#0000),radial-gradient(2px 2px at 82% 34%,#fff,#0000),radial-gradient(1.5px 1.5px at 38% 40%,#fff,#0000),radial-gradient(2px 2px at 48% 26%,#cfe0ff,#0000),linear-gradient(#070b20,#1b2a5e 70%,#0b1526 71%)',
  ],
  ['Moss', 'repeating-linear-gradient(92deg,#5f7355 0 5px,#79896a 5px 11px,#50654a 11px 17px)'],
  [
    'Brick on Jones',
    'repeating-linear-gradient(0deg,#0000 0 21px,#d8c8b4 21px 24px),repeating-linear-gradient(90deg,#8f3f2e 0 46px,#d8c8b4 46px 49px)',
  ],
  ['Plain', '#20242b'],
];
// places to rent: name, near where, area, a line, dollars a night, beds, colour of the picture
export const STAYS = [
  [
    'The Piano Parlor',
    30,
    40,
    'Monterey Square',
    '1850s row house. The piano’s in tune and the neighbors have asked about it.',
    214,
    3,
    '#7c3a2e',
  ],
  [
    'Moss & Iron',
    215,
    262,
    'Lafayette Square',
    'Parlor floor with an iron balcony over the square. Good for St. Patrick’s Day.',
    189,
    2,
    '#cdb48c',
  ],
  [
    'West Jones Garden Flat',
    -90,
    130,
    'Near Pulaski Square',
    'Garden level, with its own door on the lane and a cat who isn’t ours.',
    176,
    2,
    '#6d7f63',
  ],
  [
    'Forsyth Front Row',
    118,
    -180,
    'Forsyth Park',
    'Faces the park. You can hear the fountain with the windows open.',
    240,
    4,
    '#e2d6bd',
  ],
  [
    'Sailmaker’s Rest',
    190,
    700,
    'Oglethorpe Square',
    'One room under the roof. Low beams, so mind your head.',
    165,
    1,
    '#8c8f96',
  ],
  [
    'The Painted Victorian',
    -110,
    -560,
    'Below the park',
    'The whole house, porch on three sides, and it’s pink.',
    142,
    3,
    '#5b7fa3',
  ],
  [
    'Ardsley Bungalow',
    760,
    -2860,
    'Ardsley Park',
    '1920s bungalow with a screened porch. You’ll want the screens.',
    128,
    2,
    '#4f7a5c',
  ],
  [
    'Little Place in Sandfly',
    4700,
    -8480,
    'Sandfly',
    'Two bedrooms, close enough to smell the barbecue place.',
    98,
    2,
    '#c48a4a',
  ],
  ['Bluff Drive Hideout', 6374, -8742, 'Isle of Hope', 'On the bluff. The porch swing faces the river.', 260, 3, '#d9d2c0'],
  [
    'Back River Cottage',
    24499,
    -1818,
    'Tybee Island',
    'Two blocks from the beach, and it has parking, which is the whole reason to book it.',
    232,
    3,
    '#63b0b5',
  ],
  [
    'North End Cottage',
    23868,
    1405,
    'Tybee, north end',
    'Next door to the lighthouse. Blackout curtains included.',
    205,
    2,
    '#e07a5f',
  ],
  ['Layover Lodge', -11951, 2580, 'By the airport', 'A bed near the airport. Coffee’s on at four.', 88, 1, '#8a96a3'],
];
export function phone(X) {
  const { $, P, st, snd, toast, hh, TR, V } = X,
    S = {
      on: false,
      app: null,
      cash: 240,
      book: [],
      chat: [],
      msg: [],
      un: 0,
      tab: 0,
      stay: null,
      tx: [],
      wall: 0,
      tone: 0,
      big: 0,
      calls: 1,
      pics: [],
      pi: null,
      sub: '',
      call: null,
    },
    KEY = 'peach-1',
    el = $('ph'),
    scr = $('phS');
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (o.cash != null) S.cash = o.cash;
    if (Array.isArray(o.book)) S.book = o.book;
    if (Array.isArray(o.tx)) S.tx = o.tx;
    for (const k of ['wall', 'tone', 'big', 'calls', 'sign']) if (o[k] != null) S[k] = o[k];
  } catch {}
  const save = () => {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          cash: S.cash,
          book: S.book,
          tx: S.tx.slice(0, 30),
          wall: S.wall,
          tone: S.tone,
          big: S.big,
          calls: S.calls,
          sign: S.sign,
        }),
      );
    } catch {}
  };
  const pay = (n, what) => {
    S.cash = round((S.cash + n) * 100) / 100;
    S.tx.unshift([what, n]);
    S.tx.length = min(S.tx.length, 30);
    save();
  };
  const text = (from, w) => {
    let m = S.msg.find((q) => q.from === from);
    if (!m) S.msg.unshift((m = { from, L: [], un: 0 }));
    else S.msg.sort((a, b) => (b === m) - (a === m));
    m.L.push(w);
    m.un++;
    ping(from, w, 'msg');
  };
  // ---- photos are kept in the browser, newest first
  let db = null;
  try {
    const q = indexedDB.open('peach', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('ph', { keyPath: 'id' });
    q.onsuccess = () => {
      db = q.result;
      const g = db.transaction('ph').objectStore('ph').getAll();
      g.onsuccess = () => {
        for (const o of g.result.sort((a, b) => b.id - a.id))
          if (!S.pics.some((x) => x.id === o.id)) S.pics.push({ ...o, url: URL.createObjectURL(o.b) });
        wall();
      };
    };
  } catch {}
  const store = (f) => {
    try {
      f(db.transaction('ph', 'readwrite').objectStore('ph'));
    } catch {}
  };
  function shot(cv) {
    const k = document.createElement('canvas'),
      w = min(1600, cv.width);
    k.width = w;
    k.height = round((w * cv.height) / cv.width);
    k.getContext('2d').drawImage(cv, 0, 0, k.width, k.height);
    k.toBlob(
      (b) => {
        if (!b) return;
        const o = { id: Date.now(), b, at: X.where(), hr: hh(st.hour) };
        S.pics.unshift({ ...o, url: URL.createObjectURL(b) });
        store((s) => s.put(o));
        for (const q of S.pics.splice(60)) {
          URL.revokeObjectURL(q.url);
          store((s) => s.delete(q.id));
        }
        if (S.on) draw();
      },
      'image/jpeg',
      0.86,
    );
  }
  const wallOf = (w) => {
    if (typeof w === 'string') {
      const p = S.pics.find((q) => 'p' + q.id === w);
      return p ? `#111 center/cover url(${p.url})` : WALLS[0][1];
    }
    return WALLS[w]?.[1] || WALLS[0][1];
  };
  const wall = () => {
    scr.style.background = S.app && !S.call ? '' : wallOf(S.wall);
  };
  // ---- somebody calling
  const CALLS = [
    [
      'Mom',
      [
        'Oh, you picked up. Are you eating?',
        'Your aunt’s asking if you’re coming Sunday. I said yes.',
        'Okay. Love you. Wear a seat belt.',
      ],
    ],
    [
      'Unknown number',
      [
        'We have been trying to reach you about your convertible’s extended warranty.',
        'This is your final notice.',
        'To speak to a representative, press one.',
      ],
    ],
    [
      'Cousin Dre',
      [
        'Where are you? I’m on River Street.',
        'They’ve got a band out here and it’s free.',
        'If you come, bring cash. The truck doesn’t take cards.',
      ],
    ],
    [
      'Tybee Bait & Tackle',
      [
        'Your shrimp order’s ready.',
        'Nine pounds, heads on. It’s under your number.',
        'Huh. Wrong number, then. You want any shrimp?',
      ],
    ],
  ];
  let ci = 0;
  function ring() {
    if (!S.calls || S.call || TR.job || X.story()?.on || st.mode === 'title' || st.mode === 'load') return;
    const [w, L] = CALLS[ci++ % CALLS.length];
    S.call = { w, L, st: 'in', t: 14, i: 0 };
    snd.ring?.(S.tone, 1);
    open(S.app);
  }
  // somebody in the story
  function dial(w, L) {
    S.call = { w, L, st: 'in', t: 22, i: 0 };
    snd.ring?.(S.tone, 1);
    open(S.app);
  }
  const hang = () => {
    S.call = null;
    snd.ring?.(0, 0);
    draw();
  };
  let pT = 0;
  function ping(a, b, app) {
    const n = $('phN');
    n.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`;
    n.dataset.app = app;
    n.classList.add('on');
    pT = 6;
    snd.click?.();
    draw();
  }
  const bt = (a, l, c = '') => `<button class="${c}" data-a="${esc(a)}">${l}</button>`,
    head = (t, r = '') => `<header><h2>${t}</h2>${r}</header>`,
    clock = () => hh(st.hour).replace(/ ?([ap]m)/i, '');

  // ---------------------------------------------------------------- pictures
  // a listing's front, drawn from its colour
  const front = (c, n) => {
    const r = (k) => (Math.abs(Math.sin(n * 12.9 + k * 78.2)) * 43758) % 1,
      f = 2 + (n % 2),
      w = 3 + ((n * 7) % 2),
      W = 120 / w;
    let s = `<rect width="300" height="150" fill="${n % 3 ? '#bfe0ee' : '#f7c9a8'}"/><rect y="128" width="300" height="22" fill="#8a8f7c"/>`;
    s += `<rect x="90" y="${132 - f * 42}" width="120" height="${f * 42}" fill="${c}"/>`;
    s +=
      n % 2
        ? `<path d="M82 ${132 - f * 42}h136l-22-22H104Z" fill="#3d3a3c"/>`
        : `<rect x="84" y="${124 - f * 42}" width="132" height="9" fill="#2f2b2c"/>`;
    for (let i = 0; i < f; i++)
      for (let k = 0; k < w; k++) {
        if (i === f - 1 && k === n % w) continue;
        s += `<rect x="${90 + W * (k + 0.28)}" y="${142 - f * 42 + i * 42}" width="${W * 0.44}" height="24" rx="1" fill="${r(i * 5 + k) > 0.6 ? '#ffe3a1' : '#2d3f49'}" stroke="#f4eee2" stroke-width="2"/>`;
      }
    s += `<rect x="${90 + W * ((n % w) + 0.26)}" y="98" width="${W * 0.48}" height="34" fill="#22333a"/><path d="M${88 + W * (n % w)} 132h${W + 4}l5 6h-${W + 14}Z" fill="#d9d2c4"/>`;
    s += `<circle cx="${40 + r(1) * 20}" cy="64" r="34" fill="#5f7f4b"/><circle cx="${58 + r(2) * 12}" cy="78" r="24" fill="#6f9156"/><rect x="50" y="86" width="7" height="46" fill="#5b4636"/><circle cx="252" cy="72" r="30" fill="#5f7f4b"/><rect x="249" y="92" width="7" height="40" fill="#5b4636"/><path d="M26 80q4 16 0 24m16-20q3 14 0 22m14-16q4 12 1 20" stroke="#a9b58f" stroke-width="3" fill="none"/>`;
    return `<svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice">${s}</svg>`;
  };
  // a scrap of the route, straight from the streets
  const mini = (r) => {
    if (!r?.p?.length) return '';
    const p = r.p,
      a = min(...p.map((q) => q[0])),
      b = max(...p.map((q) => q[0])),
      c = min(...p.map((q) => q[1])),
      d = max(...p.map((q) => q[1])),
      k = min(260 / max(60, b - a), 92 / max(60, d - c)),
      f = (q) => [(150 + (q[0] - (a + b) / 2) * k).toFixed(1), (60 - (q[1] - (c + d) / 2) * k).toFixed(1)],
      s = max(1, floor(p.length / 90)),
      L = p.filter((_, i) => i % s === 0 || i === p.length - 1).map((q) => f(q).join(' '));
    const [x0, y0] = f(p[0]),
      [x1, y1] = f(p[p.length - 1]);
    return `<svg class="rt" viewBox="0 0 300 120"><path d="M0 30h300M0 88h300M70 0v120M210 0v120" stroke="#00000010" stroke-width="7"/><path d="M${L.join('L')}" fill="none" stroke="#1b1b1f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x0}" cy="${y0}" r="7" fill="#fff" stroke="#1b1b1f" stroke-width="4"/><rect x="${x1 - 7}" y="${y1 - 7}" width="14" height="14" rx="2" fill="#d11e78" stroke="#fff" stroke-width="3"/></svg>`;
  };

  // ---------------------------------------------------------------- the apps
  const A = {
    home: () =>
      `<div class="hm">${APPS.map(([id, n, c, g]) => {
        const b = id === 'msg' ? S.msg.reduce((s, m) => s + m.un, 0) : id === 'ride' && TR.offer ? 1 : 0;
        return `<button data-a="app:${id}"><i style="background:linear-gradient(160deg,${c})">${G(g)}</i>${b ? `<em>${b}</em>` : ''}<span>${n}</span></button>`;
      }).join('')}</div>`,
    ride() {
      const o = TR.offer,
        j = TR.job,
        d = TR.done;
      let h = `<nav>${bt('rt:0', 'Drive', S.tab ? '' : 'on')}${bt('rt:1', 'Ride', S.tab ? 'on' : '')}</nav>`;
      if (S.tab) {
        if (j) return head('Goober') + h + '<p>Finish your current ride first.</p>';
        return (
          head('Goober') +
          h +
          '<p>Choose where to go. A car will pick you up and drive you there.</p><ul class="ls">' +
          ['river', 'forsyth', 'market', 'jal', 'mall', 'marina', 'arm', 'tpier', 'tlight', 'air', 'pooler', 'outlets']
            .map((k) => {
              const q = SPOTS[k],
                m = hypot(q[1] - P.x, q[2] + P.z) * 1.28;
              return m < 250
                ? ''
                : `<li>${bt('go:' + k, `<b>${q[0]}</b><span>${(m / 1609).toFixed(1)} mi</span><u>${usd(4 + (m / 1609) * 1.6)}</u>`)}</li>`;
            })
            .join('') +
          '</ul>'
        );
      }
      if (o)
        return (
          head('Goober') +
          `<div class="card"><small>${esc(o.why)}</small><h3>${esc(o.who)} <span>★ ${o.stars}</span></h3>${mini(S.rt)}<dl><dt>${o.away.toFixed(1)} mi away</dt><dd>${esc(o.a.name)}</dd><dt>${o.mi.toFixed(1)} mi trip</dt><dd>${esc(o.b.name)}</dd></dl><strong>${usd(o.fare)}${o.sg > 1 ? ` <span>${o.sg.toFixed(1)}× busy</span>` : ''}</strong>${bt('ok', `Accept<i class="tm" style="--t:${o.t}s"></i>`, 'pri')}${bt('no', 'Decline', 'sub')}</div>`
        );
      if (j) {
        const pk = j.st !== 'drop';
        return (
          head('Goober') +
          `<div class="card"><small>${pk ? 'Picking up' : 'On the way'}</small><h3>${esc(j.who)} <span>★ ${j.stars}</span></h3>${mini(PLAYpath())}<dl><dt>${pk ? 'From' : 'To'}</dt><dd>${esc(pk ? j.a.name : j.b.name)}</dd>${pk ? `<dt>To</dt><dd>${esc(j.b.name)}</dd>` : ''}</dl>${j.line ? `<blockquote>${esc(j.line)}</blockquote>` : ''}<strong>${usd(j.fare)}</strong>${P.car ? bt('auto', X.AU().on ? 'Self-driving is on' : 'Let the car drive', X.AU().on ? 'sub' : 'pri') + bt('skip', 'Skip ahead', 'sub') : '<p>Get in your car to start.</p>'}${bt('cx', 'Cancel ride', 'sub')}</div>`
        );
      }
      if (d)
        return (
          head('Goober') +
          `<div class="card"><small>Dropped off at ${esc(d.to)}</small><h3>${'★'.repeat(d.stars)}<span>${'★'.repeat(5 - d.stars)}</span></h3><dl><dt>Fare</dt><dd>${usd(d.fare)}</dd><dt>Tip</dt><dd>${usd(d.tip)}</dd><dt>Trip</dt><dd>${d.mi.toFixed(1)} mi, ${d.min} min</dd></dl><p>${d.stars === 5 ? `${esc(d.who)} gave you five stars.` : d.stars > 3 ? 'A good ride.' : d.stars > 1 ? 'A rough ride. No tip.' : 'Very rough. They complained.'}</p>${bt('nx', 'Next ride', 'pri')}${bt('off', 'Stop driving', 'sub')}</div>`
        );
      return (
        head('Goober') +
        h +
        (TR.online
          ? `<div class="look"><i></i><b>Looking for riders</b><span>Your phone will buzz when there’s a ride.</span></div>${bt('off', 'Go offline', 'sub')}`
          : `<p>Pick people up, take them where they’re going, and go easy on the bricks. Smooth rides tip better.</p><div class="two"><div><b>${TR.n}</b>rides today</div><div><b>${usd(TR.cash)}</b>earned</div></div>${bt('on', 'Go online', 'pri')}`)
      );
    },
    stay() {
      if (S.see != null) {
        const s = STAYS[S.see],
          b = S.book.includes(S.see),
          m = hypot(s[1] - P.x, s[2] + P.z);
        return (
          head(`<button data-a="see:" class="bk">‹ Stays</button>`) +
          `<div class="hero">${front(s[7], S.see)}</div><h3>${esc(s[0])}</h3><p class="dim">${esc(s[3])}, ${s[6]} bed${s[6] > 1 ? 's' : ''}, ★ ${(4.6 + ((S.see * 7) % 4) / 10).toFixed(1)}</p><p>${esc(s[4])}</p>` +
          (b
            ? `${S.in === S.see ? bt('zz:8', 'Sleep till morning', 'pri') + bt('zz:19', 'Nap till evening', 'sub') + bt('fit', 'Change clothes', 'sub') : bt('nav:' + S.see, `Take me there, ${(m / 1609).toFixed(1)} mi`, 'pri') + '<p class="dim">The door code is under the mat. Press F at the front door.</p>'}${bt('co', 'Check out', 'sub')}`
            : `<strong>$${s[5]} <span>a night</span></strong>${S.cash >= s[5] ? bt('bk', 'Book it', 'pri') : '<p>You don’t have enough for this one. Goober rides pay cash.</p>'}`)
        );
      }
      const L = STAYS.map((s, i) => [s, i, hypot(s[1] - P.x, s[2] + P.z)]).sort(
        (a, b) => S.book.includes(b[1]) - S.book.includes(a[1]) || a[2] - b[2],
      );
      return (
        head('Y’allBnB') +
        `<div class="st">${L.map(([s, i, d]) => `<button data-a="see:${i}">${front(s[7], i)}<b>${esc(s[0])}</b><span>${esc(s[3])}${d > 80 ? `, ${(d / 1609).toFixed(1)} mi` : ''}</span><u>${S.book.includes(i) ? 'Yours tonight' : '$' + s[5] + ' a night'}</u></button>`).join('')}</div>`
      );
    },
    crab: () =>
      head('Clawd') +
      `<div class="ct" id="phC">${(S.chat.length ? S.chat : [[1, 'Hi, I’m Clawd. I’m a crab. I can give directions, change the weather or the time, play music, and find you a room.']]).map(([a, w]) => `<p class="${a ? 'a' : 'u'}">${esc(w)}</p>`).join('')}${S.typ ? '<p class="a ty"><i></i><i></i><i></i></p>' : ''}</div><div class="sg">${(S.sug || ['Take me to Tybee', 'What’s near me?', 'Make it rain', 'What’s up tonight?']).map((q) => bt('ask:' + q, esc(q))).join('')}</div><form id="phF"><input id="phQ" autocomplete="off" placeholder="Ask Clawd" aria-label="Ask Clawd"><button aria-label="Send">↑</button></form>`,
    fly: () => {
      const pl = V.PL;
      return (
        head('Wingit') +
        '<p>Two planes are waiting at the airport.</p>' +
        (pl
          ? Object.entries(X.KINDS)
              .map(([k, q]) => `<div class="card"><h3>${q.n}</h3><p>${q.s}</p>${bt('fly:' + k, 'Take me to it', 'pri')}</div>`)
              .join('') + '<p class="dim">W for power, arrows to climb and bank, Space to brake, F to get out.</p>'
          : '<p>The airport is still loading.</p>')
      );
    },
    maps: () =>
      head('Maps') +
      `<canvas id="phM" width="600" height="420" aria-label="Map around you"></canvas><ul class="ls">${Object.entries(SPOTS)
        .map(([k, q]) => [k, q[0], hypot(q[1] - P.x, q[2] + P.z)])
        .filter((q) => !/^An? /.test(q[1]))
        .sort((a, b) => a[2] - b[2])
        .map(
          ([k, n, d]) =>
            `<li>${bt('mp:' + k, `<b>${n}</b><span>${d > 80 ? (d / 1609).toFixed(1) + ' mi' : 'You’re here'}</span>`)}</li>`,
        )
        .join('')}</ul>${bt('find', 'Search every street', 'sub')}`,
    msg() {
      if (S.th) {
        const m = S.msg.find((q) => q.from === S.th);
        m.un = 0;
        return (
          head(`<button data-a="th:" class="bk">‹</button> ${esc(m.from)}`) +
          `<div class="ct">${m.L.map((w) => `<p class="a">${esc(w)}</p>`).join('')}</div>`
        );
      }
      return (
        head('Messages') +
        (S.msg.length
          ? `<ul class="ls">${S.msg.map((m) => `<li>${bt('th:' + m.from, `<b>${m.un ? '● ' : ''}${esc(m.from)}</b><span>${esc(m.L[m.L.length - 1].slice(0, 44))}</span>`)}</li>`).join('')}</ul>`
          : '<p>No messages yet.</p>')
      );
    },
    music: () => {
      const [cur, L, song] = X.radio();
      return (
        head('Radio') +
        `<div class="np" style="--c:${HUES[max(0, cur)]}"><b>${esc(cur > 0 ? L[cur].split(', ')[0] : 'Radio off')}</b><span>${esc(cur > 0 ? song || L[cur].split(', ')[1] : 'Pick a station')}</span></div><ul class="ls">${L.map(
          (n, i) => {
            const [a, g] = n.split(', '),
              [, w, f] = a.match(/^(.*?) ([\d.]+)$/) || [0, a, ''];
            return `<li style="--c:${HUES[i]}" class="${i === cur ? 'on' : ''}">${bt('st:' + i, `<b>${esc(w)}</b><span>${esc(g || 'Just the street')}</span><u>${f}</u>`)}</li>`;
          },
        ).join('')}</ul>${P.car ? '' : '<p class="dim">Plays in the car, or through earbuds when you’re walking.</p>'}`
      );
    },
    sky: () => {
      const L = X.sky();
      return (
        head('Night Sky') +
        `<p>Over Savannah at ${hh(st.hour)}, ${X.date()}.</p><ul class="ls">${L.map(([n, alt, w, m]) => `<li><button data-a="look:${esc(n)}"><b>${n}</b><span>${alt > 0 ? `${round(alt)}° up, ${w}` : 'Below the horizon'}</span><u>${alt > 0 ? m : ''}</u></button></li>`).join('')}</ul>${bt('night', 'Make it 10 pm', 'sub')}`
      );
    },
    wx: () => {
      const w = X.weather();
      return (
        head('Weather') +
        magnolia() +
        `<div class="wx"><b>${w.t}°</b><span>${w.s}</span></div><dl><dt>Sunrise</dt><dd>${w.up}</dd><dt>Sunset</dt><dd>${w.dn}</dd><dt>Tide</dt><dd>${w.tide}</dd></dl>${bt('rain', w.rain ? 'Clear it up' : 'Call for rain', 'pri')}<nav>${bt('hr:7', 'Morning')}${bt('hr:13', 'Noon')}${bt('hr:19.4', 'Sunset')}${bt('hr:22', 'Night')}</nav>`
      );
    },
    cash: () =>
      head('Wallet') +
      `<div class="wx"><b>${usd(S.cash)}</b><span>to spend</span></div><p>${X.nuts()[0]} of ${X.nuts()[1]} golden peanuts found. There’s one in every square. A few are in the air.</p>${
        S.tx.length
          ? `<ul class="ls tx">${S.tx
              .slice(0, 12)
              .map(([w, n]) => `<li><b>${esc(w)}</b><u class="${n > 0 ? 'in' : ''}">${n > 0 ? '+' : '−'}${usd(abs(n))}</u></li>`)
              .join('')}</ul>`
          : '<p>No transactions yet. Goober rides pay cash.</p>'
      }`,
    set: () =>
      S.sub === 'wall'
        ? head(`<button data-a="sub:" class="bk">‹ Settings</button>`) +
          `<div class="wl">${WALLS.map(([n, c], i) => `<button data-a="wall:${i}" class="${S.wall === i ? 'on' : ''}"><i style="background:${c}"></i><span>${n}</span></button>`).join('')}${S.pics
            .slice(0, 12)
            .map(
              (q) =>
                `<button data-a="wall:p${q.id}" class="${S.wall === 'p' + q.id ? 'on' : ''}"><i style="background:center/cover url(${q.url})"></i><span>${esc(q.at)}</span></button>`,
            )
            .join('')}</div>`
        : S.sub === 'tone'
          ? head(`<button data-a="sub:" class="bk">‹ Settings</button>`) +
            `<ul class="ls">${TONES.map((n, i) => `<li>${bt('tone:' + i, `<b>${S.tone === i ? '✓ ' : ''}${n}</b><span>Tap to hear it</span>`)}</li>`).join('')}</ul>`
          : head('Settings') +
            `<ul class="ls"><li>${bt('sub:wall', `<b>Wallpaper</b><span>${typeof S.wall === 'string' ? 'Your photo' : WALLS[S.wall][0]}</span>`)}</li><li>${bt('rumb', `<b>Rumble</b><span>${rumble.on ? 'On' : 'Off'}</span>`)}</li><li>${bt('sub:tone', `<b>Ringtone</b><span>${TONES[S.tone]}</span>`)}</li><li>${bt('calls', `<b>Calls</b><span>${S.calls ? 'On' : 'Do not disturb'}</span>`)}</li><li>${bt('big', `<b>Bigger phone</b><span>${S.big ? 'On' : 'Off'}</span>`)}</li><li>${bt('mix', '<b>Game volume</b><span>Music, cars, city and bugs</span>')}</li><li>${bt('lapse', `<b>Time-lapse while the car drives</b><span>${X.lapse() ? 'On, five times faster' : 'Off'}</span>`)}</li><li>${bt('hud', '<b>Hide everything</b><span>Press H to bring it back</span>')}</li></ul><p class="dim">Peach OS 4</p>`,
  };
  // today's reading: the same all day, new tomorrow, and different for every sign
  const luck = (s) => {
    let h = (st.month * 53 + st.day * 97 + s * 131 + 7) >>> 0;
    const r = (n) => ((h = (Math.imul(h ^ (h >>> 13), 1274126177) + 9973) >>> 0) >>> 5) % n;
    r(3);
    return {
      sq: SQ[r(SQ.length)],
      hr: 8 + r(14),
      av: AVOID[r(AVOID.length)],
      st: 1 + r(X.radio()[1].length - 1),
      day: st.month * 10 + st.day,
    };
  };
  const wheel = (Z, me) => {
    const at = (lon, r) => {
      const a = ((180 - (lon - me * 30)) * Math.PI) / 180;
      return [(150 + r * Math.cos(a)).toFixed(1), (150 + r * Math.sin(a) * 1).toFixed(1)];
    };
    let s = '';
    for (let i = 0; i < 12; i++) {
      const [a, b] = at(i * 30, 146),
        [c, d] = at(i * 30, 112),
        [e, g] = at(i * 30 + 15, 129);
      s += `<path d="M${a} ${b}L${c} ${d}" stroke="#ffffff50"/><text x="${e}" y="${g}" font-size="21" fill="${i === me ? '#ffd98a' : '#e8d4ff'}">${SIGN[i][1] + T}</text>`;
    }
    // planets that crowd together step inward
    const P2 = Z.filter((q) => q[0] !== 'Rising').sort((a, b) => a[1] - b[1]);
    let last = -99,
      k = 0;
    for (const [n, lon] of P2) {
      k = lon - last < 13 ? k + 1 : 0;
      last = lon;
      const [x, y] = at(lon, 94 - (k % 3) * 25),
        [u, v] = at(lon, 112);
      s += `<circle cx="${u}" cy="${v}" r="3" fill="#ffd98a"/><text x="${x}" y="${y}" font-size="22" fill="#fff">${PGL[n] + T}</text>`;
    }
    return `<svg class="wh" viewBox="0 0 300 300" role="img" aria-label="Where the planets are in the zodiac today"><g fill="none" stroke="#ffffff70"><circle cx="150" cy="150" r="146"/><circle cx="150" cy="150" r="112"/><circle cx="150" cy="150" r="26"/></g><g text-anchor="middle" dominant-baseline="central">${s}</g></svg>`;
  };
  A.zod = () => {
    const me = S.sign;
    if (me == null || S.sub === 'pick')
      return (
        head('Stargrits') +
        `<p>When’s your birthday?</p><div class="zg">${SIGN.map(([n, g, d], i) => `<button data-a="zs:${i}" class="${i === me ? 'on' : ''}"><i>${g + T}</i><b>${n}</b><span>${d}</span></button>`).join('')}</div>`
      );
    const Z = X.zodiac(),
      g = Object.fromEntries(Z.map((q) => [q[0], q])),
      l = luck(me),
      ho = (lon) => ((sg(lon) - me + 12) % 12) + 1,
      back = Z.filter((q) => q[2]).map((q) => q[0]),
      S2 = SIGN[me];
    if (S.sub === 'duo')
      return (
        head('<button data-a="sub:" class="bk">‹ Today</button>') +
        (S.duo == null
          ? `<p>${S2[0]} and who?</p><div class="zg">${SIGN.map(([n, q], i) => `<button data-a="zd:${i}"><i>${q + T}</i><b>${n}</b></button>`).join('')}</div>`
          : duo(me, S.duo))
      );
    return (
      head('Stargrits', bt('sub:pick', S2[1] + T + ' ' + S2[0], 'mini')) +
      `<p class="big">${HOUSE[ho(g.Moon[1]) - 1]}</p><p>The Moon’s in ${SIGN[sg(g.Moon[1])][0]}, your ${nth(ho(g.Moon[1]))} house. Venus is in ${SIGN[sg(g.Venus[1])][0]}, so love is ${VEN[sg(g.Venus[1])]} right now. ${MAR[sg(g.Mars[1])]}</p>` +
      (back.length
        ? `<p>${back.join(' and ')} ${back.length > 1 ? 'are' : 'is'} going backward. ${back.includes('Mercury') ? 'Double-check messages and directions.' : 'Look again at old plans.'}</p>`
        : '<p>No planets are in retrograde today.</p>') +
      `<dl><dt>Lucky square</dt><dd>${l.sq}</dd><dt>Lucky hour</dt><dd>${hh(l.hr)}</dd><dt>Lucky station</dt><dd>${esc(X.radio()[1][l.st].split(', ')[0])}</dd><dt>Avoid</dt><dd>${l.av}</dd></dl>${bt('zq', S.lk === l.day ? 'Found today' : 'Take me to my lucky square', 'pri')}${bt('zr', 'Play my station', 'sub')}${bt('sub:duo', 'Compare two signs', 'sub')}` +
      wheel(Z, me) +
      `<ul class="ls">${Z.map(([n, lon, r]) => `<li><b>${PGL[n] + T} ${n === 'Rising' ? 'Rising now' : n}</b><u>${dg(lon)}${r ? ', backward' : ''}</u></li>`).join('')}</ul><p class="dim">Planet positions for ${X.date()}, ${hh(st.hour)}. The advice is ours.</p>`
    );
  };
  function duo(a, b) {
    const d = min((a - b + 12) % 12, (b - a + 12) % 12),
      W = [
        ['Same sign', 'You think alike. One of you has to learn to cook.'],
        ['Next-door neighbors', 'Very polite. Give it until the second hurricane.'],
        ['Easy company', 'You can sit on a porch for two hours and say nothing.'],
        ['Friction', 'You argue about which way to take Waters.'],
        ['A natural fit', 'You both order the shrimp.'],
        ['Hard to explain', 'Nobody’s family gets it. The dog does.'],
        ['Opposites', 'You disagree about everything and talk every day.'],
      ][d];
    return `<div class="du"><i>${SIGN[a][1] + T}</i><i>${SIGN[b][1] + T}</i></div><h3>${SIGN[a][0]} and ${SIGN[b][0]}</h3><p class="big">${W[0]}</p><p>${W[1]}</p>${bt('zd:', 'Try somebody else', 'sub')}`;
  }
  // the storm, where it is and where it's going
  const magnolia = () => {
    const H = X.story();
    if (!H) return '';
    const k = H.on ? min(1, (H.ch + 0.4) / 5) : 0,
      x = 292 - k * 172,
      y = 142 - k * 74,
      cat = H.s > 0.85 ? 'Category 2' : H.s > 0.55 ? 'Category 1' : H.s > 0.25 ? 'Tropical storm' : 'Offshore';
    return `<div class="sm"><svg viewBox="0 0 300 150"><rect width="300" height="150" fill="#1d4a63"/><path d="M0 0H176L150 26 142 48 126 62 118 84 96 112 88 150H0Z" fill="#54704a"/><circle cx="121" cy="68" r="4" fill="#fff"/><text x="60" y="66" font-size="12" fill="#fff">Savannah</text>${H.on ? `<path d="M${x} ${y}L62 6 158 -8Z" fill="#ffffff38"/>` : ''}<g transform="translate(${x} ${y})"><circle r="17" fill="#ff4f8f" opacity=".35"/><path d="M0-15a10 10 0 0 0-8 15 9 9 0 0 1 8-8 8 8 0 0 1 0 16 9 9 0 0 1-3 7A15 15 0 0 0 8 0 9 9 0 0 1 0 8a8 8 0 0 1 0-16 9 9 0 0 1 3-7Z" fill="#ff4f8f"/></g></svg><h3>Hurricane Magnolia</h3><p>${H.on ? `${cat}. Wind ${round(12 + H.s * 88)} mph, surge ${(H.surge * 3.28).toFixed(1)} ft over the tide.` : H.done ? 'The storm has passed.' : 'A tropical storm has formed east of the Bahamas.'}</p>${
      H.on
        ? `<p><b>${H.CH[H.ch][0]}.</b> ${H.CH[H.ch][1]}.</p>${bt('sx', 'Next chapter', 'sub')}${bt('sq', 'Leave the story', 'sub')}`
        : bt('ss', H.done ? 'Play it again' : H.ch ? 'Continue the story' : 'Start the story', 'pri')
    }</div>`;
  };
  A.pics = () => {
    const q = S.pi != null && S.pics[S.pi];
    if (q)
      return `<div class="vw"><img src="${q.url}" alt="Your photo at ${esc(q.at)}"><header><button data-a="pi:" class="bk">‹ Photos</button><span>${esc(q.at)}, ${q.hr}</span></header><footer>${S.pi ? bt('pi:' + (S.pi - 1), '‹', 'rd') : '<i></i>'}${bt('wall:p' + q.id, 'Wallpaper')}${bt('sv', 'Save')}${bt('del', 'Delete')}${S.pi < S.pics.length - 1 ? bt('pi:' + (S.pi + 1), '›', 'rd') : '<i></i>'}</footer></div>`;
    return (
      head('Photos', bt('app:cam', 'Camera', 'mini')) +
      (S.pics.length
        ? `<div class="gd">${S.pics.map((o, i) => `<button data-a="pi:${i}" aria-label="Photo ${i + 1}" style="background-image:url(${o.url})"></button>`).join('')}</div>`
        : '<p>Photos you take with the camera or the drone show up here.</p>')
    );
  };
  const callUI = () => {
    const c = S.call;
    return `<div class="cl"><h2>${esc(c.w)}</h2><p>${c.st === 'in' ? 'calling' : 'on the line'}</p>${c.st === 'on' && c.i ? `<blockquote>${esc(c.L[c.i - 1])}</blockquote>` : ''}<div>${bt('hang', c.st === 'in' ? 'Decline' : 'Hang up', 'red')}${c.st === 'in' ? bt('pick', 'Answer', 'grn') : ''}</div></div>`;
  };
  const PLAYpath = () => X.PLAY().path();
  function draw() {
    if (!S.on) return;
    const a = S.app || 'home',
      keep = scr.scrollTop,
      q = $('phQ')?.value;
    scr.className = S.call ? 'call' : a === 'pics' && S.pi != null ? 'pics full' : a;
    el.classList.toggle('big', !!S.big);
    wall();
    $('phW').style.background = getComputedStyle(scr).background;
    scr.innerHTML = S.call ? callUI() : A[a]();
    if (S.call) return void ($('phT').textContent = clock());
    $('phT').textContent = clock();
    scr.scrollTop = a === S.was ? keep : 0;
    S.was = a;
    if (a === 'maps') X.mapTo($('phM'));
    if (a === 'crab') {
      const c = $('phC');
      c.scrollTop = c.scrollHeight;
      if (q) $('phQ').value = q;
      $('phF').onsubmit = (e) => {
        e.preventDefault();
        ask($('phQ').value);
      };
    }
  }
  const open = (app = S.app) => {
    S.on = true;
    S.app = app;
    el.classList.add('on');
    draw();
  };
  const close = () => {
    S.on = false;
    el.classList.remove('on');
    if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
  };

  // ---------------------------------------------------------------- Clawd
  const FACT = [
    'Savannah laid out twenty-four squares. Twenty-two are left.',
    'There’s been a light on Tybee since 1736. The bottom sixty feet of this one date from 1773.',
    'Spanish moss isn’t Spanish and isn’t moss. Its closest famous cousin is the pineapple.',
    'The bench in Forrest Gump was a prop. It’s in the history museum now.',
    'In 1862, rifled cannon broke through Fort Pulaski’s walls in about thirty hours.',
    'I’m a blue crab. The Latin name, Callinectes, means beautiful swimmer.',
    'The tide here rises and falls about seven feet, twice a day.',
  ];
  function reply(w) {
    const t = w.toLowerCase().replace(/[’]/g, "'"),
      has = (...a) => a.some((q) => new RegExp('\\b' + q + (q.length < 5 ? '\\b' : '')).test(t));
    if (has('kill', 'hurt myself', 'suicid', 'die'))
      return [
        'That sounds heavy, and I’m only a crab in a game. If any of it is about you, please talk to someone you trust or a crisis line where you live. I mean it.',
        [],
      ];
    // somewhere to go
    const m = t.match(/(?:take me to|go to|drive to|directions to|route to|where is|find|get me to)\s+(?:the\s+)?(.+?)[?.!]*$/),
      q = (m ? m[1] : t).trim();
    if (q.length > 2 && !/^me /.test(q)) {
      const hit =
        Object.entries(SPOTS).find(
          ([, s]) =>
            s[0].toLowerCase().replace(/^the /, '').includes(q) || q.includes(s[0].toLowerCase().replace(/^(the|an?) /, '')),
        ) ||
        (q.includes('tybee') && ['tpier', SPOTS.tpier]) ||
        (q.includes('beach') && ['tpier', SPOTS.tpier]);
      const g = hit ? { name: hit[1][0], u: hit[1][1], v: hit[1][2] } : m && X.find(m[1]);
      if (g) {
        X.goal(g);
        const mi = (X.PLAY().path()?.len || hypot(g.u - P.x, g.v + P.z) * 1.3) / 1609;
        return [
          `${g.name}, ${mi.toFixed(1)} miles. ${P.car ? 'It’s on your GPS. Press Z for self-driving.' : 'It’s on your GPS. Z calls the car.'}`,
          P.car ? ['Skip the drive', 'Play some jazz'] : ['Call my car', 'What’s near me?'],
        ];
      }
    }
    if (has('call my car', 'my car', 'summon')) {
      X.AU().toggle();
      return [
        P.car ? 'You’re in it. I’ve switched self-driving on or off.' : 'It’s on its way. Wait by the road.',
        ['Take me to River Street', 'Play some jazz'],
      ];
    }
    if (has('rain', 'storm')) {
      X.rain(!has('stop', 'clear', 'no rain'));
      return [has('stop', 'clear', 'no rain') ? 'Clearing up.' : 'Rain’s starting.', ['Stop the rain', 'What’s near me?']];
    }
    for (const [k, h, n] of [
      ['sunset', 19.4, 'Set to sunset.'],
      ['sunrise', 6.9, 'Set to sunrise.'],
      ['midnight', 23.9, 'Set to midnight.'],
      ['night', 22, 'Set to night.'],
      ['morning', 8, 'Set to morning.'],
      ['noon', 12.5, 'Set to noon.'],
    ])
      if (t.includes(k) && has('make it', 'set', 'skip to', 'wait')) {
        X.hour(h);
        return [n, ['What’s up tonight?', 'Take me to Tybee']];
      }
    if (has('plane', 'fly', 'pilot', 'airport') && !has('drone')) {
      setTimeout(() => open('fly'), 1400);
      return ['There are two planes at the airport. Opening Wingit.', []];
    }
    if (has('drone'))
      return ['Press X to launch it. You hang on underneath. Press L and it follows your car.', ['Take me to Forsyth Park']];
    if (has('horoscope', 'astrology', 'zodiac', 'my sign', 'stargrits', 'retrograde')) {
      setTimeout(() => open('zod'), 1200);
      return ['Opening Stargrits.', []];
    }
    if (has('sky', 'star', 'planet', 'moon', 'up tonight')) {
      const L = X.sky().filter((q) => q[1] > 5);
      return [
        L.length
          ? `Up right now: ${L.map((q) => q[0]).join(', ')}. ${st.hour > 7 && st.hour < 19 ? 'It’s too light out to see them.' : 'It’s darkest out at Tybee.'}`
          : 'No planets are up right now, only stars.',
        ['Make it night', 'Take me to Tybee'],
      ];
    }
    if (has('play', 'music', 'song', 'radio')) {
      const L = X.radio()[1];
      let i = L.findIndex((n) =>
        n
          .toLowerCase()
          .split(/[ ,]+/)
          .some((q) => q.length > 3 && t.includes(q)),
      );
      if (i < 0) i = (random() * L.length) | 0;
      X.tune(i);
      return [`${L[i]}.`, ['Play something else', 'Take me to Forsyth Park']];
    }
    if (has('stay', 'rent', 'sleep', 'hotel', 'room')) {
      setTimeout(() => open('stay'), 1200);
      return ['Opening Y’allBnB.', []];
    }
    if (has('money', 'job', 'work', 'cash')) {
      S.tab = 0;
      setTimeout(() => open('ride'), 1200);
      return [`You’ve got ${usd(S.cash)}. You can earn more driving for Goober.`, []];
    }
    if (has('near', 'around here', 'where am i')) {
      const L = Object.values(SPOTS)
        .map((q) => [q[0], hypot(q[1] - P.x, q[2] + P.z)])
        .filter((q) => !/^An? /.test(q[0]))
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3);
      return [
        `You’re ${X.where()}. Nearby: ${L.map((q) => `${q[0]} (${q[1] < 500 ? round(q[1] * 3.28) + ' feet' : (q[1] / 1609).toFixed(1) + ' miles'})`).join(', ')}.`,
        L.map((q) => 'Take me to ' + q[0].replace(/^The /, 'the ')),
      ];
    }
    if (has('who are you', 'what are you', 'claude', 'your name', 'are you real', 'ai'))
      return [
        'I’m Clawd, a crab in a phone in a game. I know the squares, the tides and where to park.',
        ['Tell me something true', 'What’s near me?'],
      ];
    if (has('fact', 'true', 'history', 'tell me')) return [pick(FACT), ['Another one, tell me', 'What’s near me?']];
    if (has('joke', 'funny'))
      return [
        pick([
          'Why don’t crabs share? We’re shellfish.',
          'A man asked me the quickest way to Tybee. I said, are you walking or driving? He said driving. I said, that’s the quickest way.',
          'How do you find a crab at low tide? Take your shoes off.',
        ]),
        ['Another joke', 'What’s near me?'],
      ];
    if (has('thank')) return ['You’re welcome.', ['What’s near me?']];
    if (has('skip'))
      return [X.skip() ? 'Skipping ahead.' : 'Set a place first and get in the car. Then I can skip it.', ['What’s near me?']];
    if (has('hello', 'hi', 'hey', "y'all")) return ['Hi. What do you need?', null];
    return ['I don’t know that one. Try a place, the weather, the time, music or rides.', null];
  }
  function ask(w) {
    w = w.trim().slice(0, 160);
    if (!w || S.typ) return;
    if (!S.chat.length)
      S.chat.push([
        1,
        'Hi, I’m Clawd. I’m a crab. I can give directions, change the weather or the time, play music, and find you a room.',
      ]);
    S.chat.push([0, w]);
    S.typ = 1;
    if ($('phQ')) $('phQ').value = '';
    draw();
    setTimeout(
      () => {
        const [r, s] = reply(w);
        S.typ = 0;
        S.chat.push([1, r]);
        S.sug = s?.length ? s : null;
        draw();
      },
      550 + random() * 500,
    );
  }

  // ---------------------------------------------------------------- what the buttons do
  function act(a) {
    const i = a.indexOf(':'),
      k = i < 0 ? a : a.slice(0, i),
      v = i < 0 ? '' : a.slice(i + 1);
    snd.click?.();
    if (k === 'app') {
      if (v === 'cam') {
        close();
        X.PLAY().photo(true);
        return;
      }
      S.app = v;
      S.see = null;
      S.th = null;
      S.pi = null;
      S.sub = '';
    } else if (k === 'rt') S.tab = +v;
    else if (k === 'on') {
      TR.online = 1;
      TR.done = null;
      TR.wait = 1.5 + random() * 2;
    } else if (k === 'off') {
      TR.online = 0;
      TR.done = null;
    } else if (k === 'nx') {
      TR.done = null;
      TR.wait = 1.5;
    } else if (k === 'ok') TR.accept();
    else if (k === 'no') TR.decline();
    else if (k === 'cx') TR.end(0);
    else if (k === 'rumb') rumble.set(!rumble.on);
    else if (k === 'auto') X.AU().on ? 0 : X.AU().toggle();
    else if (k === 'skip') {
      if (X.skip()) close();
    } else if (k === 'go') {
      const q = SPOTS[v],
        m = (hypot(q[1] - P.x, q[2] + P.z) * 1.28) / 1609,
        f = 4 + m * 1.6;
      if (S.cash < f) toast('You don’t have enough for that ride');
      else if (X.hail({ name: q[0], u: q[1], v: q[2] })) {
        pay(-f, 'Goober to ' + q[0].replace(/^The /, 'the '));
        close();
      }
    } else if (k === 'see') S.see = v === '' ? null : +v;
    else if (k === 'bk') {
      const s = STAYS[S.see];
      pay(-s[5], s[0]);
      S.book.push(S.see);
      save();
      setTimeout(
        () => text('Your host', `Thanks for booking ${s[0]}. The door code is under the mat. Checkout’s at eleven.`),
        2500,
      );
    } else if (k === 'co') {
      S.book = S.book.filter((q) => q !== S.see);
      S.in = null;
      save();
    } else if (k === 'nav') {
      const s = STAYS[+v];
      X.goal({ name: s[0], u: s[1], v: s[2], stay: +v });
      close();
    } else if (k === 'zz') {
      X.sleep(+v);
      close();
    } else if (k === 'fit') X.dress();
    else if (k === 'ask') return ask(v);
    else if (k === 'fly') {
      close();
      X.plane(v);
    } else if (k === 'mp') {
      const q = SPOTS[v];
      X.goal({ name: q[0], u: q[1], v: q[2] });
      close();
    } else if (k === 'find') {
      close();
      X.PLAY().S.tab = 'gps';
      X.PLAY().guide(true);
      $('gpsQ')?.focus();
    } else if (k === 'th') S.th = v || null;
    else if (k === 'st') X.tune(+v);
    else if (k === 'look') X.lookAt(v);
    else if (k === 'night') X.hour(22);
    else if (k === 'rain') X.rain(!X.weather().rain);
    else if (k === 'hr') X.hour(+v);
    else if (k === 'mix') {
      close();
      $('bSnd').click();
      return;
    } else if (k === 'pick') {
      snd.ring?.(0, 0);
      S.call.st = 'on';
      S.call.t = 0.6;
    } else if (k === 'hang') return hang();
    else if (k === 'zs') {
      S.sign = +v;
      S.sub = '';
      S.was = '';
      save();
    } else if (k === 'zd') S.duo = v === '' ? null : +v;
    else if (k === 'zq') {
      const l = luck(S.sign),
        q = X.find(l.sq);
      if (S.lk === l.day) toast('You already found it today');
      else if (q) {
        X.goal({ name: l.sq, u: q.u, v: q.v });
        close();
      }
    } else if (k === 'ss') {
      const H = X.story();
      close();
      H.start(H.done ? 0 : H.ch);
      return;
    } else if (k === 'sx') {
      close();
      X.story().next();
      return;
    } else if (k === 'sq') X.story().stop();
    else if (k === 'zr') X.tune(luck(S.sign).st);
    else if (k === 'sub') {
      S.sub = v;
      S.duo = null;
      S.was = '';
    } else if (k === 'wall') {
      S.wall = v[0] === 'p' ? v : +v;
      save();
      if (S.app === 'pics') toast('That’s your wallpaper now');
    } else if (k === 'tone') {
      S.tone = +v;
      save();
      snd.ring?.(S.tone, 2);
    } else if (k === 'calls') {
      S.calls = S.calls ? 0 : 1;
      save();
    } else if (k === 'big') {
      S.big = S.big ? 0 : 1;
      save();
    } else if (k === 'pi') S.pi = v === '' ? null : +v;
    else if (k === 'sv') {
      const q = S.pics[S.pi],
        l = document.createElement('a');
      l.href = q.url;
      l.download = 'savannah-' + q.id + '.jpg';
      l.click();
    } else if (k === 'del') {
      const [q] = S.pics.splice(S.pi, 1);
      store((s) => s.delete(q.id));
      if (S.wall === 'p' + q.id) S.wall = 0;
      S.pi = S.pics.length ? min(S.pi, S.pics.length - 1) : null;
    } else if (k === 'lapse') X.lapse(!X.lapse());
    else if (k === 'hud') {
      close();
      X.hud();
      return;
    }
    draw();
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (b && el.contains(b)) {
      act(b.dataset.a);
      if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
    } else if (e.target.closest('#phB')) {
      S.see = S.th = S.pi = null;
      S.sub = '';
      if (S.call) hang();
      else if (S.app) {
        S.app = null;
        draw();
      } else close();
    }
  });
  $('phN').onclick = () => {
    $('phN').classList.remove('on');
    open($('phN').dataset.app);
  };
  // news from the road
  TR.on = (w) => {
    if (w === 'offer') {
      const o = TR.offer;
      S.rt = X.route(o.a.u, o.a.v, o.b.u, o.b.v, true);
      if (!S.on || S.app !== 'ride') ping('Goober', `${o.who}, ${o.away.toFixed(1)} miles away. ${usd(o.fare)}`, 'ride');
    } else if (w === 'done' && X.story()?.on) TR.done = null;
    else if (w === 'done') {
      const d = TR.done;
      pay(d.fare + d.tip, 'Ride for ' + d.who);
      S.tab = 0;
      open('ride');
      if (random() < 0.5)
        setTimeout(
          () =>
            text(
              d.who,
              pick(
                d.stars > 4
                  ? [
                      'Made it with time to spare. Thank you!',
                      'Thanks again for the ride.',
                      'I think I left my umbrella in your car.',
                    ]
                  : ['Please drive slower next time.', 'I asked for a refund.'],
              ),
            ),
          20000 + random() * 30000,
        );
    } else if (w === 'line' && TR.job?.line) X.line(TR.job.line, TR.job.who);
    if (S.on && S.app === 'ride') draw();
  };
  let zt = 3,
    cl = 260,
    mom = 95,
    tk = 0;
  const MOM = [
    'Call me when you get a minute. Nothing’s wrong.',
    'Your cousin said she saw your car on Bay Street.',
    'Did you RSVP to Nola’s wedding? She’s counting chairs.',
    'It’s supposed to rain tomorrow. Bring a jacket.',
    'I made too much gumbo. Come get some.',
  ];
  function step(dt) {
    if (pT > 0 && (pT -= dt) <= 0) $('phN').classList.remove('on');
    if (!X.story()?.on && (mom -= dt) < 0) {
      mom = 420 + random() * 400;
      if (MOM.length && st.mode !== 'title') text('Mom', MOM.shift());
    }
    if (S.sign != null && (zt -= dt) < 0) {
      zt = 1;
      const l = luck(S.sign);
      if (S.lk !== l.day) {
        const q = X.find(l.sq);
        if (q && hypot(P.x - q.u, P.z + q.v) < 32) {
          S.lk = l.day;
          pay(7.77, 'Found on the ground');
          snd.ring?.(4, 2);
          ping('Stargrits', `You found your lucky square, and ${usd(7.77)} on the ground.`, 'zod');
        }
      }
    }
    if ((cl -= dt) < 0) {
      cl = 700 + random() * 500;
      ring();
    }
    if (S.call && (S.call.t -= dt) < 0) {
      const c = S.call;
      if (c.st === 'in' || c.i >= c.L.length) {
        if (c.st === 'in') text(c.w, 'Missed call');
        hang();
      } else {
        c.t = 1.8 + c.L[c.i++].length * 0.055;
        snd.hey?.(c.w === 'Mom' ? 205 : 130, 0.1, 0.1, 0);
        draw();
      }
    }
    if (S.on && (tk -= dt) < 0) {
      tk = 1;
      $('phT').textContent = clock();
      if (S.app === 'music' || (S.app === 'ride' && TR.job)) draw();
    }
  }
  return Object.assign(S, {
    open,
    close,
    toggle: () => (S.on ? close() : open(TR.offer ? 'ride' : S.app)),
    step,
    draw,
    text,
    ping,
    pay,
    ask,
    shot,
    ring,
    tones: TONES,
    act,
    dial,
    bump: (v) => TR.bump(v),
  });
}
