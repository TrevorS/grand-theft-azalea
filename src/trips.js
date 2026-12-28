// Goober: real people waiting at a door, who walk to your car, ride, talk, and walk in at the other end.
// Every trip has a reason, and only runs at hours when somebody would make it.
import * as THREE from 'three';
const { sin, cos, PI, hypot, atan2, max, min, abs, round, floor, random } = Math,
  clamp = (x, a, b) => min(b, max(a, x)),
  pick = (a) => a[(random() * a.length) | 0];

// name, east, north, what kind of place it is
export const SPOTS = {
  forsyth: ['Forsyth Park', -2, -130],
  river: ['River Street', 62, 1196],
  market: ['City Market', -205, 965],
  bay: ['Bay Street', 60, 1105],
  cath: ['The Cathedral', 236, 322],
  chip: ['Chippewa Square', 30, 540],
  monterey: ['Monterey Square', 24, 40],
  hotel: ['A hotel on Bay Street', 190, 1105],
  inn: ['An inn off Madison Square', 30, 290],
  bull: ['Bull Street', 6, -760],
  daffin: ['Daffin Park', 1990, -2300],
  stadium: ['Grayson Stadium', 2230, -2345],
  thunder: ['Thunderbolt', 5284, -2800],
  mall: ['Oglethorpe Mall', 120, -7480],
  hosp: ['The hospital on Waters', 1500, -6100],
  derenne: ['Derenne Avenue', 420, -4970],
  arm: ['Armstrong Campus', -2700, -11780],
  jal: ['Jalapeños', 4629, -8566],
  sand: ['Sandfly', 4640, -8620],
  marina: ['The Isle of Hope marina', 6394, -8700],
  bluff: ['Bluff Drive', 6462, -8826],
  mayer: ['Lake Mayer', 3076, -7727],
  small: ['Savannah Mall', -4201, -11190],
  windsor: ['Windsor Forest', -329, -11081],
  ardsley: ['Ardsley Park', 700, -2900],
  air: ['The airport', -12450, 3560],
  pooler: ['Pooler', -15172, 501],
  outlets: ['The outlets in Pooler', -16908, 3333],
  garden: ['Garden City', -6733, 2936],
  wilm: ['Wilmington Island', 11500, -3300],
  tpier: ['The Tybee pier', 24880, -1480],
  tlight: ['The Tybee lighthouse', 24010, 1600],
  tybee: ['A beach house on Tybee', 24499, -1818],
  fort: ['Fort Pulaski', 19700, 800],
};
// from, to, first hour, last hour, why, then what they say on the way
const T = [
  [
    'air',
    'hotel',
    7,
    23,
    'Just landed',
    [
      'First time here. Is it always this humid?',
      'My sister gave me a list of places to eat.',
      'Is that the moss everybody talks about?',
    ],
  ],
  [
    'hotel',
    'air',
    4,
    18,
    'Flight to catch',
    [
      'Boards at quarter past. Are we okay?',
      'I’ve got a box of pralines for the office. Three are gone already.',
      'We’re coming back in the spring.',
    ],
  ],
  [
    'outlets',
    'windsor',
    11,
    21,
    'Shopping bags',
    [
      'Can you pop the trunk? It’s a lot of bags.',
      'That parking lot took me twenty minutes.',
      'You can turn that up if you want.',
    ],
  ],
  [
    'river',
    'inn',
    17,
    26,
    'Long dinner',
    [
      'We were supposed to be home by nine.',
      'I turned my ankle on those cobblestones.',
      'Did you see that ship go by? It was huge.',
    ],
  ],
  [
    'inn',
    'tpier',
    8,
    15,
    'Beach day',
    [
      'I packed too much. Is there shade out there?',
      'Somebody told me you can see dolphins from the pier.',
      'There’s the marsh. I love this drive.',
    ],
  ],
  [
    'tpier',
    'inn',
    14,
    22,
    'Sandy feet',
    ['Sorry about the sand. I tried to brush it off.', 'A gull took my fries right out of the basket.', 'I’m so sunburned.'],
  ],
  [
    'tlight',
    'river',
    10,
    19,
    'Climbed the lighthouse',
    [
      'A hundred and seventy-eight steps. My legs are shaking.',
      'You can see Hilton Head from the top.',
      'I got a magnet for my mother.',
    ],
  ],
  [
    'arm',
    'mall',
    9,
    20,
    'Between classes',
    ['I need shoes for a thing on Friday.', 'I’ve got a paper due at midnight.', 'I haven’t started it.'],
  ],
  [
    'mall',
    'arm',
    10,
    21,
    'Back to campus',
    ['I got the shoes.', 'I’ve still got that paper to write.', 'Can you drop me by the library?'],
  ],
  [
    'forsyth',
    'jal',
    11,
    21,
    'Lunch plans',
    [
      'I’m meeting my sister. She’s already got a table.',
      'I get the same thing every time.',
      'If you go left here you miss the light.',
    ],
  ],
  [
    'jal',
    'ardsley',
    12,
    23,
    'Full',
    ['I’m so full.', 'We should’ve split one.', 'It’s the third house on the left, with the blue door.'],
  ],
  [
    'marina',
    'cath',
    9,
    18,
    'A wedding',
    ['I’m doing a reading. I’m nervous.', 'Is my collar straight?', 'What time is it? Are we late?'],
  ],
  [
    'cath',
    'marina',
    11,
    22,
    'The reception',
    [
      'That was a nice service. Everybody cried.',
      'The reception’s at the marina. They rented the whole dock.',
      'My feet hurt already.',
    ],
  ],
  [
    'hosp',
    'sand',
    0,
    24,
    'Night shift, over',
    [
      'I just got off a fourteen-hour shift.',
      'It was a good night, though. Quiet.',
      'If I fall asleep, wake me at Montgomery Cross Road.',
    ],
  ],
  [
    'sand',
    'hosp',
    5,
    22,
    'New grandbaby',
    ['It’s a girl. Seven pounds, two ounces.', 'They called me at four this morning.', 'They named her after my mother.'],
  ],
  [
    'stadium',
    'market',
    19,
    24,
    'Ball game',
    ['The first baseman was dancing between pitches.', 'My kids lost their voices.', 'I almost caught a foul ball.'],
  ],
  [
    'market',
    'stadium',
    16,
    20,
    'Tickets to the game',
    [
      'I was on the ticket list for three years.',
      'Have you been? It’s not like regular baseball.',
      'I got the yellow shirt and everything.',
    ],
  ],
  [
    'bay',
    'pooler',
    15,
    20,
    'Headed home',
    ['You can take the interstate this time of day.', 'We moved out there for the schools.', 'I do this drive twice a day.'],
  ],
  [
    'pooler',
    'bay',
    6,
    11,
    'Work',
    ['I’ve got a nine o’clock.', 'My car’s in the shop until Thursday.', 'You can see the bridge from my desk.'],
  ],
  [
    'garden',
    'river',
    10,
    22,
    'Off the docks',
    ['I drive a crane. Twelve-hour shift.', 'We unloaded a thirteen-hundred-footer today.', 'I’m going straight to dinner.'],
  ],
  [
    'wilm',
    'forsyth',
    9,
    18,
    'Farmers market',
    [
      'I need tomatoes and a loaf of bread.',
      'They sell out of the bread by ten.',
      'I tried growing my own. The squirrels got them.',
    ],
  ],
  [
    'fort',
    'thunder',
    10,
    17,
    'History trip',
    [
      'The walls only held about thirty hours.',
      'You can still see where the shells hit.',
      'Is there anywhere to get shrimp on the way?',
    ],
  ],
  [
    'thunder',
    'tybee',
    10,
    22,
    'Weekend house',
    ['We left the groceries on the counter.', 'Watch for turtles on the causeway.', 'We’ve got the place till Sunday.'],
  ],
  [
    'bull',
    'mayer',
    7,
    19,
    'Walking club',
    ['We do two laps and then get coffee.', 'Watch out for the geese, they’re mean.', 'I brought you a peach.'],
  ],
  [
    'chip',
    'monterey',
    9,
    24,
    'A ghost tour',
    [
      'Are you coming on the tour? It’s ninety minutes.',
      'My wife booked this. I don’t like the dark.',
      'They said one house has a haunted parrot.',
    ],
  ],
  [
    'small',
    'bluff',
    10,
    20,
    'Dinner at Grandma’s',
    ['She’ll have made enough for twenty.', 'She makes red rice every Sunday.', 'It’s the yellow house on the bluff.'],
  ],
];
const NAMES = [
  'Delphine',
  'Marcus',
  'Imani',
  'Walt',
  'Rosalind',
  'Teo',
  'Priya',
  'Hank',
  'Lucille',
  'Desmond',
  'June',
  'Amara',
  'Curtis',
  'Mei',
  'Odessa',
  'Ray',
  'Simone',
  'Otis',
  'Nell',
  'Andre',
  'Bettina',
  'Kofi',
  'Pearl',
  'Lamar',
];

export function trips({ D, P, C, city, LF, gy, solids, snd, st, toast, route, PLAY, CL, onEvent }) {
  const slot = city.PL + 1,
    A = { online: 0, offer: null, job: null, log: [], n: 0, cash: 0, wait: 0 };
  let ph = 0;
  // a doorstep: pavement beside the street, on the side with room to stand
  const curb = (k) => {
    const [name, u, v] = SPOTS[k],
      n = D.nearest(u, v, 900, 1) || D.nearest(u, v, 2500, 1);
    if (!n) return null;
    const s = clamp(n.s, 9, max(9, n.e.len - 9)),
      off = n.e.o ? 0 : 1.8,
      q = D.along(n.e, s, off),
      hw = (n.e.w || 7) / 2 + (n.e.k >= 2 ? 1.8 : 1.5);
    let side = D.along(n.e, s, hw);
    for (let g = 0; g < 5 && solids.push(side[0], -side[1], 0.35); g++) side = D.along(n.e, s + (g + 1) * 3, hw);
    return { name, u: q[0], v: q[1], su: side[0], sv: side[1], n };
  };
  const ok = (t) => {
    const h = st.hour;
    return (h >= t[2] && h <= t[3]) || h + 24 <= t[3];
  };
  function offer(near) {
    // mostly close by, now and then a long one
    const L = T.filter(ok).map((t) => {
      const a = SPOTS[t[0]];
      return [hypot(a[1] - P.x, a[2] + P.z), t];
    });
    L.sort((a, b) => a[0] - b[0]);
    for (let g = 0; g < 9; g++) {
      const t = L[min(L.length - 1, floor(random() ** 1.8 * min(L.length, near ? 6 : 11)))]?.[1];
      if (!t || t === A.last) continue;
      const a = curb(t[0]),
        b = curb(t[1]);
      if (!a || !b) continue;
      const r1 = route(P.x, -P.z, a.u, a.v, true),
        r2 = route(a.u, a.v, b.u, b.v, true);
      if (!r1?.len || !r2?.len || r1.len > 26000) continue;
      const mi = r2.len / 1609,
        sg = 1 + (random() < 0.25 ? 0.4 + random() * 0.6 : 0);
      A.last = t;
      return (A.offer = {
        t: 18,
        a,
        b,
        why: t[4],
        say: t[5],
        who: pick(NAMES),
        stars: (4.5 + random() * 0.5).toFixed(2),
        away: r1.len / 1609,
        mi,
        sg,
        fare: round((3.2 + mi * 1.35 + (r2.len / 13 / 60) * 0.32) * sg * 100) / 100,
        len: r2.len,
      });
    }
    return null;
  }
  function accept() {
    const o = A.offer;
    if (!o) return;
    A.offer = null;
    A.job = Object.assign(o, { st: 'pick', bump: 0, tt: 0, w: 0, k: 0, x: o.a.su, z: -o.a.sv, yaw: 0 });
    city.crowd.dress(slot);
    o.f0 = 95 + random() * 125;
    PLAY().setGoal({ name: `Pick up ${o.who}`, u: o.a.u, v: o.a.v, r: 4 });
    onEvent?.('go');
  }
  const decline = () => {
    A.offer = null;
    A.wait = 3 + random() * 5;
    onEvent?.('no');
  };
  function end(done) {
    const j = A.job;
    if (!j) return;
    A.job = null;
    PLAY().setGoal(null);
    if (!done) {
      if (j.st === 'pick') city.crowd.set(slot, 0, -60, 0, 0, 0, 0, 0, 0);
      A.wait = 8;
      toast('Ride cancelled');
      onEvent?.('end');
      return;
    }
    const late = j.tt / j.par,
      stars = clamp(5 - max(0, floor((late - 1.15) * 3)) - floor(j.bump / 2), 1, 5),
      tip = stars > 3 ? round((1.5 + random() * 4 + j.mi * 0.25) * 100) / 100 : 0;
    A.n++;
    A.cash += j.fare + tip;
    A.done = { who: j.who, to: j.b.name, fare: j.fare, tip, stars, min: max(1, round(j.tt / 60)), mi: j.mi, clean: j.bump < 0.5 };
    A.log.unshift(A.done);
    A.wait = 9;
    snd.chime?.(1);
    onEvent?.('done');
  }
  const bump = (v) => {
    if (A.job?.st === 'drop') {
      A.job.bump += v;
      if (v > 0.5) A.say?.(A.job, pick(['Hey!', 'Whoa!', 'Easy!', 'Watch it!']), 0, 1);
    }
  };
  const place = (j, clip, am, yaw = j.yaw) => city.crowd.set(slot, j.x, gy(j.x, j.z) + 0.12, j.z, yaw, ph, am, clip, 1);
  // walk to a point; true when there
  const walk = (j, x, z, dt) => {
    const dx = x - j.x,
      dz = z - j.z,
      d = hypot(dx, dz);
    if (d < 0.35) return true;
    const v = min(1.5, d + 0.4);
    j.yaw = atan2(dx, dz);
    j.x += (dx / d) * v * dt;
    j.z += (dz / d) * v * dt;
    ph += v * dt * 4.1;
    place(j, 0, 1);
    return false;
  };
  const door = (c, s) => {
    const w = (c.hw || 0.95) + 0.45,
      b = -0.5;
    return [c.x + cos(c.yaw) * w * s + sin(c.yaw) * b, c.z - sin(c.yaw) * w * s + cos(c.yaw) * b];
  };
  function step(dt) {
    if (A.online && !A.job && !A.offer && (A.wait -= dt) < 0) {
      A.wait = 5;
      if (offer(A.n < 1)) {
        snd.chime?.(1);
        onEvent?.('offer');
      }
    }
    if (A.offer && (A.offer.t -= dt) < 0) decline();
    const j = A.job;
    if (!j) {
      if (A.out) {
        // walking away from the car
        const o = A.out;
        o.t -= dt;
        if (o.t < 0 || walk(o, o.gx, o.gz, dt)) {
          A.out = null;
          city.crowd.set(slot, 0, -60, 0, 0, 0, 0, 0, 0);
        }
      }
      return;
    }
    const c = P.car,
      sp = c ? hypot(c.vx, c.vz) : 9,
      near = hypot(P.x - j.x, P.z - j.z);
    if (j.st === 'pick') {
      j.yaw = near < 60 ? atan2(P.x - j.x, P.z - j.z) : atan2(j.a.u - j.x, -j.a.v - j.z);
      if (near < 400) place(j, LF.clip(near < 48 ? 'wave' : 'phone'), 0);
      if (near < 30 && !j.hi) {
        j.hi = 1;
        A.say?.(j, `${j.who}! Over here!`, 0, 1);
      }
      if (c && near < 13 && sp < 1) {
        j.st = 'in';
        j.w = 0;
        PLAY().setGoal(null);
        A.say?.(j, pick(['Hi! For me?', 'Perfect timing.', 'You found me.', 'Afternoon!']), 0, 1);
        onEvent?.('in');
      }
    } else if (j.st === 'in') {
      j.w += dt;
      if (!c || sp > 2.5) {
        j.st = 'pick';
        PLAY().setGoal({ name: `Pick up ${j.who}`, u: P.x, v: -P.z, r: 6 });
        return;
      }
      const s = hypot(door(c, 1)[0] - j.x, door(c, 1)[1] - j.z) < hypot(door(c, -1)[0] - j.x, door(c, -1)[1] - j.z) ? 1 : -1,
        q = door(c, s);
      if (walk(j, q[0], q[1], dt) || j.w > 11) {
        snd.door();
        j.st = 'drop';
        j.tt = 0;
        j.par = j.len / 12.5 + 40;
        j.next = 7;
        PLAY().setGoal({ name: j.b.name, u: j.b.u, v: j.b.v, r: 5 });
        onEvent?.('ride');
      }
    } else {
      j.tt += dt;
      // in an open car you can see them beside you
      if (c?.type === 'cabrio' && P.show)
        city.crowd.set(slot, P.x - cos(c.yaw) * 0.74, P.y, P.z + sin(c.yaw) * 0.74, P.yaw, 0, 0, P.pose, 1);
      else city.crowd.set(slot, 0, -60, 0, 0, 0, 0, 0, 0);
      if ((j.next -= dt) < 0 && j.k < j.say.length) {
        j.next = 15 + random() * 9;
        j.line = j.say[j.k++];
        j.lt = 7;
        snd.hey?.(j.f0, 0.09, 0.2, 0);
        onEvent?.('line');
      }
      if (j.lt > 0 && (j.lt -= dt) <= 0) {
        j.line = '';
        onEvent?.('line');
      }
      if (c && hypot(P.x - j.b.u, P.z + j.b.v) < 13 && sp < 1) {
        snd.door();
        const s =
            hypot(door(c, 1)[0] - j.b.su, door(c, 1)[1] + j.b.sv) < hypot(door(c, -1)[0] - j.b.su, door(c, -1)[1] + j.b.sv)
              ? 1
              : -1,
          q = door(c, s);
        const nx = j.b.su - j.b.u,
          nz = -(j.b.sv - j.b.v),
          l = hypot(nx, nz) || 1;
        A.out = { x: q[0], z: q[1], yaw: c.yaw, gx: j.b.su + (nx / l) * 5, gz: -j.b.sv + (nz / l) * 5, t: 14, f0: j.f0 };
        A.say?.(A.out, pick(['Thank you!', 'Thanks for the ride.', 'Have a good one.', 'Take care.']), 0, 1);
        end(1);
      }
    }
  }
  return Object.assign(A, { step, offerNow: offer, accept, decline, end, bump, slot, curb });
}
