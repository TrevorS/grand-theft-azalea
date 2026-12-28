// What you feel rather than hear: vibration on Android, a controller's motors on a computer, and on an iPhone, where a
// page may do neither, a short low hum from the speaker that you can feel through the case.
const KEY = 'gta-feel',
  { min, max } = Math;
let on = true,
  hum = null,
  last = 0,
  until = 0;
try {
  on = localStorage.getItem(KEY) !== '0';
} catch {}
const Q = new URLSearchParams(location.search),
  still = Q.has('still') && !Q.has('feel'),
  IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  touch = matchMedia('(pointer:coarse)').matches;

export const rumble = {
  get on() {
    return on;
  },
  set(v) {
    on = !!v;
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {}
    if (on) feel(0.7, 120);
    else navigator.vibrate?.(0);
  },
  // the sound module lends its low hum
  speaker(f) {
    hum = f;
  },
};

// v: how hard, 0 to 1. ms: how long. pat: on and off times for a phone that can vibrate. low: heavy motor or light one
export function feel(v, ms = 60, pat, low = 1) {
  if (!on || still || v < 0.04 || document.hidden) return;
  const n = performance.now();
  // a light knock never cuts a heavy one short
  if (n < until && v < last) return;
  v = min(1, v);
  last = v;
  until = n + ms * 0.8;
  for (const g of navigator.getGamepads?.() || [])
    g?.vibrationActuator
      ?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: v * low, weakMagnitude: v * (1.15 - low * 0.75) })
      ?.catch?.(() => {});
  if (!touch) return;
  if (navigator.vibrate) navigator.vibrate(pat || max(6, ms * (0.35 + 0.65 * v)));
  else if (IOS && ms > 30) hum?.(v, ms / 1000);
}

// going over something rough: the faster, the closer together
let next = 0;
export function rough(v, sp, dt) {
  if (v <= 0 || sp < 1.5) return;
  if ((next -= dt) > 0) return;
  next = max(0.07, 0.5 / sp);
  feel(min(0.4, v * (0.12 + sp * 0.012)), 40, 7, 0.3);
}
