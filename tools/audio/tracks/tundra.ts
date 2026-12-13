/**
 * "Glass Wind" - Frostspire Tundra battle theme. F# minor (Aeolian), 132 BPM.
 *
 * Cold and airy, but always moving: a glass-mallet ostinato in eighths that
 * accents 3+3+2 across the bar, a bouncing octave bass, a steady kick and a
 * snare that cracks only once a bar until the last chorus. Over it a clear,
 * high lead: three quick notes pushing off, then a long glide (C# F# G# A...).
 * No leading tone anywhere: the music never quite thaws. Over D the ostinato
 * keeps its F# minor notes, which makes the chord a cold Dmaj9; the lead leans
 * on G#, its raised eleventh.
 *
 *   bars  1-4   frost        F#m F#m Dmaj7 E     ostinato and wind alone, the kick wakes up
 *   bars  5-12  A            F#m Dmaj7 F#m Dmaj7 / Bm A Esus4 E    the push-and-glide motif
 *   bars 13-20  A'           the same, with a second voice in fourths and thirds below
 *   bars 21-28  B            D E F#m C#m / D E A E    half time, the ostinato down to its accents, the lead climbs whole chords
 *   bars 29-32  build        F#m F#m D E         a layer a bar, the motif in fragments, the snare rolls
 *   bars 33-40  A''          the theme in full: backbeat, open hats, glints above
 *   bars 41-44  turnaround   Bm D Esus4 E        the motif once more, then the wind takes it back to the top
 */
import { BASS, CRASH, GLINT, HAT, HAT_OPEN, KICK, SNARE, SNARE_BODY, SWELL, TOM } from '../patches.ts';
import { Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Clear high lead: a sine with a steady touch of FM, like an ocarina made of glass. */
const ICE_LEAD: Patch = {
  wave: 'sine',
  fm: { ratio: 2, index: 0.7, decay: 8 },
  env: [0.012, 0.18, 0.78, 0.22],
  vibrato: { rate: 5.4, cents: 9, delay: 0.28 },
  // Its third harmonic lands near 4 kHz on the top notes; take the edge off it.
  lowpass: { hz: 3600, q: 0.6 },
};

/** Glass mallet for the ostinato: a bright, inharmonic strike that melts into a pure tone. */
const ICE_BELL: Patch = { wave: 'sine', fm: { ratio: 3.5, index: 1.3, decay: 0.12 }, env: [0.002, 0.6, 0, 0.5] };

/** Thin, airy pad: a narrow pulse, slowly shifting, with the low end taken out. */
const AURORA: Patch = {
  wave: 'pulse',
  duty: 0.22,
  pwm: { depth: 0.12, rate: 0.19 },
  unison: { voices: 3, cents: 8, width: 0.9 },
  env: [1.1, 1, 0.8, 1.8],
  lowpass: { hz: 1700, q: 0.7 },
  highpass: 240,
};

/** Wind howling over the ice: noise through a resonant filter that follows the note, so the gusts have a pitch. */
const GALE: Patch = { wave: 'noise', env: [1.8, 0.6, 0.8, 2.4], lowpass: { hz: 520, q: 4, keyTrack: 1 }, highpass: 300 };

export function tundra(): Song {
  const s = new Song({
    id: 'tundra',
    name: 'Glass Wind',
    bpm: 132,
    beatsPerBar: 4,
    bars: 44,
    key: 'F# minor (Aeolian)',
    scale: ['F#', 'G#', 'A', 'B', 'C#', 'D', 'E'],
    lufs: -17,
    fx: { delayBeats: 0.75, delayFeedback: 0.34, delayLevel: 0.8, reverbSize: 0.86, reverbDamp: 0.3, reverbLevel: 1.25, lowpassHz: 11000 },
  });

  const prog = [
    ...['F#m', 'F#m', 'Dmaj7', 'E'],
    ...['F#m', 'Dmaj7', 'F#m', 'Dmaj7', 'Bm', 'A', 'Esus4', 'E'],
    ...['F#m', 'Dmaj7', 'F#m', 'Dmaj7', 'Bm', 'A', 'Esus4', 'E'],
    ...['D', 'E', 'F#m', 'C#m', 'D', 'E', 'A', 'E'],
    ...['F#m', 'F#m', 'D', 'E'],
    ...['F#m', 'Dmaj7', 'F#m', 'Dmaj7', 'Bm', 'A', 'Esus4', 'E'],
    ...['Bm', 'D', 'Esus4', 'E'],
  ];
  // Per chord: bass root, the four ostinato tones (low to high) and the pad voicing.
  const chords: Record<string, { root: string; tones: string[]; pad: string }> = {
    'F#m': { root: 'F#2', tones: ['F#4', 'A4', 'C#5', 'E5'], pad: '[A3 C#4 E4]' },
    Dmaj7: { root: 'D2', tones: ['F#4', 'A4', 'C#5', 'E5'], pad: '[A3 C#4 F#4]' },
    Bm: { root: 'B1', tones: ['F#4', 'A4', 'B4', 'D5'], pad: '[A3 B3 D4]' },
    A: { root: 'A1', tones: ['E4', 'A4', 'C#5', 'E5'], pad: '[A3 C#4 E4]' },
    Esus4: { root: 'E2', tones: ['E4', 'A4', 'B4', 'E5'], pad: '[A3 B3 E4]' },
    E: { root: 'E2', tones: ['E4', 'G#4', 'B4', 'E5'], pad: '[G#3 B3 E4]' },
    D: { root: 'D2', tones: ['F#4', 'A4', 'D5', 'E5'], pad: '[A3 D4 F#4]' },
    'C#m': { root: 'C#2', tones: ['E4', 'G#4', 'C#5', 'E5'], pad: '[G#3 C#4 E4]' },
  };
  const section = (bar: number) => (bar <= 4 ? 'frost' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : bar <= 32 ? 'build' : bar <= 40 ? 'a3' : 'turn');

  const lead = s.track('lead', ICE_LEAD, { gain: 0.24, delay: 0.25, reverb: 0.35 });
  const second = s.track('second voice', ICE_LEAD, { gain: 0.12, pan: 0.32, delay: 0.15, reverb: 0.35 });
  const bell = s.track('glass ostinato', ICE_BELL, { gain: 0.16, pan: -0.25, delay: 0.2, reverb: 0.4 });
  const glint = s.track('glints', GLINT, { gain: 0.1, pan: 0.45, delay: 0.4, reverb: 0.5 });
  const pad = s.track('glass pad', AURORA, { gain: 0.065, reverb: 0.5 }, { gate: 1 });
  const wind = s.track('wind', GALE, { gain: 0.3, pan: -0.3, reverb: 0.4 }, { gate: 1 });
  const bass = s.track('bass', BASS, { gain: 0.22, reverb: 0.04 });
  const kick = s.track('kick', KICK, { gain: 0.36 }, { drum: 'A1' });
  const snare = s.track('snare', SNARE, { gain: 0.24, pan: 0.05, reverb: 0.5 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.16, pan: 0.05, reverb: 0.2 }, { drum: 'A3' });
  const hat = s.track('hat', HAT, { gain: 0.28, pan: 0.3 }, { drum: 'C5' });
  const openHat = s.track('open hat', HAT_OPEN, { gain: 0.16, pan: 0.3, reverb: 0.2 }, { drum: 'C5' });
  const tom = s.track('tom', TOM, { gain: 0.22, pan: -0.2, reverb: 0.35 }, { drum: 'A2' });
  const crash = s.track('crash', CRASH, { gain: 0.2, pan: -0.1, reverb: 0.5 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.22, reverb: 0.5 }, { drum: 'C5', gate: 1 });

  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  // The ostinato walks the chord in a three-note cycle, so its accents fall 3+3+2.
  const order = [0, 2, 3, 1, 2, 3, 1, 3];
  const ostinato = (c: string) => order.map((k, i) => `${chords[c].tones[k]}:.5${i === 0 || i === 3 || i === 6 ? '>' : ''}`).join(' ');
  // In the half-time B only the accents ring: 3+3+2 left bare.
  const accents = (c: string) => `${chords[c].tones[0]}:1.5 ${chords[c].tones[1]}:1.5 ${chords[c].tones[3]}:1`;

  prog.forEach((name, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const c = chords[name];
    const r = c.root;
    const o = c.root.replace(/\d$/, (d) => String(Number(d) + 1));

    // Glass ostinato all the way through, thinned to its accents under the half-time B.
    if (sec === 'b') bell.line(bar, accents(name), { vel: 0.85 });
    else bell.line(bar, ostinato(name), { vel: sec === 'frost' ? 0.8 : 0.75 });

    // Pad: long, airy chords; it drops out at the start of the build so the build can grow.
    if (!(sec === 'build' && bar < 31)) pad.line(bar, `${c.pad}:4`, { vel: sec === 'b' ? 1.15 : sec === 'frost' || sec === 'turn' ? 1 : 0.85 });

    // Bass: bouncing octaves; long notes in B; straight eighths in the build.
    if (sec === 'frost' && bar >= 3) bass.line(bar, `${r}:2 ${o}:1 ${r}:1`, { vel: 0.85 });
    if (sec === 'a' || sec === 'a2' || sec === 'a3' || (sec === 'turn' && bar < 43)) bass.line(bar, `${r}:.5 ${o}:.5 `.repeat(4));
    if (sec === 'b') bass.line(bar, `${r}:3 ${o}:1`, { vel: 0.9 });
    if (sec === 'build') bass.line(bar, `${r}:.5 `.repeat(8), { vel: 0.8 + (bar - 29) * 0.06 });

    // Drums.
    if (sec === 'frost' && bar >= 3) {
      kick.grid(bar, bar === 3 ? 'x.......x.......' : 'x...x...x...x...', { vel: 0.85 });
      hat.grid(bar, '..x...x...x...x.', { vel: 0.7 });
    }
    if (sec === 'a' || sec === 'a2' || sec === 'a3' || (sec === 'turn' && bar < 43)) {
      kick.grid(bar, 'x...x...x...x...');
      if (sec === 'a3' || sec === 'turn') hit(bar, '....x.......x...');
      else hit(bar, '........x.......');
      hat.grid(bar, sec === 'a' ? '..x...x...x...x.' : 'x.x.x.x.x.x.x.x.', { vel: sec === 'a' ? 0.9 : 0.7 });
      if (sec === 'a3' || sec === 'turn') openHat.grid(bar, '..x...x...x...x.', { vel: 0.8 });
    }
    if (sec === 'b') {
      kick.grid(bar, 'x.......x.......', { vel: 0.9 });
      hit(bar, '........x.......', 0.9);
      hat.grid(bar, 'x...x...x...x...', { vel: 0.7 });
    }
    // The build adds a layer a bar: kick, then hats, then the snare (below).
    if (sec === 'build') {
      kick.grid(bar, 'x...x...x...x...', { vel: 0.8 + (bar - 29) * 0.05 });
      if (bar >= 30) hat.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.6 + (bar - 30) * 0.12 });
    }
  });

  // Build: the snare rolls in, toms underneath.
  hit(31, 'x...x...x.x.x.x.', 0.7);
  hit(32, 'x.x.x.x.xxxxxxxx', 0.85);
  tom.grid(32, '........x.x.x.x.', { vel: 0.9 });
  tom.grid(31, '............x.x.', { note: 'C#3', vel: 0.8 });
  // Fills into the sections.
  hit(4, '............x.xx', 0.8);
  hit(12, '............xxxx', 0.8);
  hit(20, '..........x.xxxx', 0.85);
  tom.grid(20, '............x.x.', { note: 'C#3', vel: 0.8 });
  hit(40, '..........x.xxxx', 0.9);
  // The turnaround stops on the downbeat of bar 43 and lets the wind carry the loop home.
  kick.grid(43, 'x...............');
  hit(43, 'x...............');
  bass.line(43, 'E2:8', { vel: 0.9 });
  // ...and lands on F# under the opening ostinato.
  bass.line(1, 'F#2:8', { vel: 0.75 });
  swell.line(44, 'r:1 C5:3', { vel: 0.7 });
  for (const bar of [5, 13, 21, 33]) crash.line(bar, 'C5:4', { vel: bar === 21 ? 0.7 : 1 });
  for (const bar of [4, 20, 32]) swell.line(bar, 'r:1 C5:3', { vel: 0.8 });

  // Wind: a gust before each section, and the long one that ends the loop.
  for (const [bar, note, vel] of [
    [1, 'F#4', 0.8], [3, 'C#5', 0.6], [11, 'E4', 0.6], [19, 'B4', 0.7], [21, 'A4', 0.9], [25, 'D5', 0.7], [30, 'F#4', 0.9], [43, 'E4', 0.75], [43, 'B4', 0.5],
  ] as const) {
    wind.line(bar, `${note}:6`, { vel });
  }

  // A: push off with three quick notes, glide; the motif lifts, then rides down to the open E.
  const themeA = `C#5:.5 F#5:.5 G#5:.5 A5:2.5 | r:.5 G#5:.5 A5:.5 C#6:.5 B5:2 | C#5:.5 F#5:.5 G#5:.5 A5:1.5 C#6:1 | E6:2 D6:.5 C#6:.5 A5:1 |
    D5:.5 F#5:.5 A5:.5 B5:2.5 | r:.5 A5:.5 B5:.5 E6:.5 C#6:2 |`;
  lead.line(5, `${themeA} A5:1 B5:.5 A5:.5 E5:2 | G#5:2 F#5:1 E5:1 |`);
  lead.line(13, `${themeA} E6:1 D6:.5 C#6:.5 B5:1 A5:1 | B5:2 G#5:1 E5:1 |`, { vel: 1.05 });
  second.line(
    13,
    `A4:.5 C#5:.5 E5:.5 F#5:2.5 | r:.5 E5:.5 F#5:.5 A5:.5 F#5:2 | A4:.5 C#5:.5 E5:.5 F#5:1.5 A5:1 | C#6:2 A5:.5 A5:.5 F#5:1 |
     B4:.5 D5:.5 F#5:3 | r:.5 F#5:.5 G#5:.5 C#6:.5 A5:2 | B5:1 A5:.5 A5:.5 E5:1 E5:1 | G#5:2 E5:1 B4:1 |`,
  );

  // B: half time; the lead climbs through whole chords and holds the top.
  lead.line(
    21,
    `F#5:1 A5:1 D6:2 | C#6:1 B5:1 G#5:2 | A5:1 C#6:1 E6:2 | E6:1 C#6:.5 B5:.5 G#5:2 |
     F#5:1 A5:1 D6:1 E6:1 | D6:1 B5:1 G#5:1 B5:1 | C#6:2 B5:1 A5:1 | B5:2 G#5:2 |`,
    { vel: 0.95 },
  );
  // Build: the motif in pieces, each one reaching higher.
  lead.line(29, 'r:2 C#5:.5 F#5:.5 G#5:.5 A5:.5 | r:2 C#5:.5 F#5:.5 G#5:.5 B5:.5 | r:2 D5:.5 F#5:.5 A5:.5 C#6:.5 | E5:.5 G#5:.5 B5:.5 E6:2.5 |', { vel: 0.9 });

  // A'': the theme in full, glints above.
  lead.line(33, `${themeA} A5:1 B5:.5 A5:.5 E5:2 | G#5:2 F#5:1 E5:1 |`, { vel: 1.08 });
  second.line(
    33,
    `A4:.5 C#5:.5 E5:.5 F#5:2.5 | r:.5 E5:.5 F#5:.5 A5:.5 F#5:2 | A4:.5 C#5:.5 E5:.5 F#5:1.5 A5:1 | C#6:2 A5:.5 A5:.5 F#5:1 |
     B4:.5 D5:.5 F#5:3 | r:.5 F#5:.5 G#5:.5 C#6:.5 A5:2 | E5:1 F#5:.5 E5:.5 B4:2 | E5:2 D5:1 B4:1 |`,
    { vel: 0.95 },
  );
  glint.line(1, 'r:3 C#6:.5 r:.5 | r:2.5 E6:.5 r:1 |', { vel: 0.55 });
  for (const bar of [33, 35, 37, 39]) glint.line(bar, 'r:1.5 C#6:.5 r:1 A6:.5 E6:.5 | r:2.5 F#6:.5 r:.5 C#6:.5 |', { vel: 0.8 });

  // Turnaround: the motif on Bm and its answer, then the falling fourths and a held G# for the wind.
  lead.line(41, 'D5:.5 F#5:.5 A5:.5 B5:2.5 | r:.5 A5:.5 C#6:.5 E6:.5 D6:2 | E6:1 B5:1 A5:1 E5:1 | G#5:4 |');

  return s;
}
