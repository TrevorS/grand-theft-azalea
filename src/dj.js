// The people between the songs. Each station has a host, and now and then somebody buys an ad. Spoken with the browser's own voice.
import { LEVEL } from './sound.js';
import { TITLES } from './music.js';
const { floor, min, random } = Math,
  pick = (a) => a[floor(random() * a.length)];
// name on air, pitch, speed, which kind of voice, and what they have to say
const HOST = [
  null,
  [
    'Big Clay',
    0.75,
    0.98,
    0,
    [
      'There’s a wreck on Abercorn at Eisenhower, so go around.',
      'Next hour’s all requests.',
      'We’ll be at the stadium Friday giving away tickets.',
    ],
  ],
  [
    'Miss Odette',
    0.95,
    0.88,
    1,
    [
      'There’s a trio at the bandshell tonight at seven.',
      'High tide’s a little after nine.',
      'We’ll go to midnight with no breaks.',
    ],
  ],
  [
    'Deacon Slim',
    0.7,
    0.86,
    0,
    [
      'I got a parking ticket on Bay Street this morning.',
      'I recorded this next one in my kitchen, so you might hear the refrigerator.',
      'The phones are down, so don’t call.',
    ],
  ],
  [
    'DJ Low Tide',
    0.9,
    1.08,
    0,
    [
      'Good evening, Port City.',
      'Hello to everybody working nights at the terminal.',
      'Send your tracks in. I play one new one every night.',
    ],
  ],
  [
    'Sister Lorraine',
    1.05,
    0.95,
    1,
    [
      'There’s a covered dish supper on Sunday at six.',
      'Service starts at ten, and there’s parking behind the hall.',
      'The choir’s looking for tenors.',
    ],
  ],
  [
    'Mister Ezra',
    0.8,
    0.82,
    0,
    [
      'These songs are from the islands down the coast.',
      'My grandmother sang lead on this one.',
      'These were rowing songs. You can hear the stroke.',
    ],
  ],
  [
    'Juniper',
    1.2,
    1.08,
    1,
    [
      'I found this one at a yard sale for a dollar.',
      'I’ve got a final in the morning, so be nice.',
      'Somebody took my bike. It has a yellow basket. Please call.',
    ],
  ],
  [
    'Sludge Donna',
    0.6,
    0.85,
    1,
    ['There’s a show Saturday on Bull Street, all ages.', 'This is a long one.', 'Hello to the two people who emailed.'],
  ],
  [
    'Chuy',
    0.95,
    1.08,
    0,
    [
      'Buenas tardes, Savannah.',
      'This one goes out to the kitchen crew.',
      'Dancing Saturday on Norwood, starting at eight. Wear shoes you can turn in.',
    ],
  ],
  [
    'Vesper',
    0.9,
    0.86,
    1,
    ['If you’re driving, take Victory all the way out.', 'Roads are clear tonight.', 'I’m here until four.'],
  ],
  [
    'Hollis',
    0.85,
    0.95,
    0,
    [
      'My truck hit four hundred thousand miles this morning.',
      'Dale, if you’re listening, I need my cooler back.',
      'Fish fry Friday at the lodge, plates are ten dollars.',
    ],
  ],
];
const AD = [
  'Goober. Open the app and get a ride.',
  'New homes in Pooler, from the low three hundreds. Ten minutes from the outlets.',
  'Uncle Percy’s Boiled Peanuts, on Skidaway Road. Regular or Cajun.',
  'Coastal Car Wash gets the salt, the sap and the lovebugs off. Two locations.',
  'Wingit. Planes by the hour at the airport.',
  'Ghost tours nightly at eight from Monterey Square. Kids half price.',
  'Y’allBnB. Places to stay from Tybee to the airport.',
  'Is your air conditioner ready for August? Call Low Country Cooling.',
  'This hour is brought to you by Tybee Bait and Tackle.',
];
export function dj({ snd, st, STATIONS, hh, busy }) {
  let V = null,
    n = floor(random() * AD.length);
  const voice = (w) => {
    V ||= speechSynthesis.getVoices();
    const L = V.filter((v) => /^en/i.test(v.lang)),
      f = /Samantha|Aria|Jenny|Ava|Zira|Victoria|Allison|female|Google US/i,
      m = /Alex|Guy|David|Daniel|Tom|Fred|Aaron|Google UK English Male|\bmale/i;
    return L.find((v) => (w ? f : m).test(v.name)) || L[0] || null;
  };
  // was: the song that just ended; now: the one starting
  return (was, now) => {
    const h = HOST[snd.st];
    if (!h || !snd.on || snd.muted() || busy() || !('speechSynthesis' in window) || speechSynthesis.speaking) return;
    const vol = min(1, (LEVEL.voice / 70) ** 1.5 * (LEVEL.music / 80) * 0.75);
    if (vol < 0.03) return;
    n++;
    const nm = STATIONS[snd.st].split(', ')[0],
      T = [
        `That was ${TITLES[was]}. You’re on ${nm} with ${h[0]}.`,
        `${nm}. ${hh(st.hour)} in Savannah. ${h[0]} here.`,
        `You just heard ${TITLES[was]}.`,
      ][n % 3],
      w = n % 3 === 2 ? AD[n % AD.length] : `${T} ${pick(h[4])} Here’s ${TITLES[now]}.`,
      u = new SpeechSynthesisUtterance(w);
    const v = voice(h[3]);
    if (v) u.voice = v;
    u.pitch = h[1];
    u.rate = h[2];
    u.volume = vol;
    snd.dip?.(1.2 + (w.length * 0.066) / h[2]);
    speechSynthesis.speak(u);
  };
}
