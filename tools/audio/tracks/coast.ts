/**
 * "Wreckers' Tide" - Sunken Coast battle theme. A Dorian in 6/8, a dotted quarter = 112.
 *
 * A shanty-flavoured march. A horn sings the verse and the whole crew answers
 * with the chorus, over an oom-pah tuba and squeezebox, a harp that rolls up
 * and back every bar like the swell, and boots stomping on a wooden deck.
 * The score counts eighth notes: `bpm` is the eighth-note rate (336), a bar of
 * 6/8 is six beats and a dotted quarter three.
 *
 * The motif rocks a fourth down and back up, then steps on (A E A B | C); the
 * verse climbs it in sequence on A, C and D like a building wave. The chorus
 * answers with long shouts a fourth apart and a tumbling run, and both end on
 * the same cadence (E D B G | A).
 *
 *   bars  1-4   intro       Am Am Am G              harp swell, ship's bell; tuba and boots join
 *   bars  5-12  verse       Am Am C C D D Em Am     the horn alone
 *   bars 13-20  chorus      Am G C D Am G Em Am     the crew answers, low horn an octave down
 *   bars 21-36  B           C D Em Am G Am D D / C D Em Am C D Em Em
 *                                                   the squeezebox sings in 3/4 against the 6/8; the horn joins in thirds
 *   bars 37-44  storm       Am Bm C D E over a low E   the chorus shout climbs a step at a time, drums rolling
 *   bars 45-60  verse, chorus again                 a second horn, the squeezebox doubling, a busier deck
 *   bars 61-64  turnaround  Am G D E                heave-ho hits and the ship's bell, the tuba walks down to the top
 */
import { chord, low, pick, seq, type Chord } from '../arrange.ts';
import { BELL, CRASH, HARP, HORN, KICK, SHAKER, SNARE, SNARE_BODY, SWELL, TAIKO_SKIN, TOM } from '../patches.ts';
import { Song, midi, noteName } from '../song.ts';
import type { Patch } from '../synth.ts';

/** The lead horn: two saws, a little brighter than the rack's HORN so the call carries over the deck. */
const CALL_HORN: Patch = {
  wave: 'saw',
  unison: { voices: 2, cents: 5, width: 0.3 },
  env: [0.035, 0.28, 0.8, 0.2],
  vibrato: { rate: 4.9, cents: 9, delay: 0.32 },
  lowpass: { hz: 1250, q: 0.9, envHz: 1800, envTime: 0.22, keyTrack: 0.5 },
  highpass: 110,
};

/** Squeezebox: three reeds tuned a little apart (the wet musette sound) through a soft filter. */
const SQUEEZEBOX: Patch = {
  wave: 'pulse',
  duty: 0.34,
  unison: { voices: 3, cents: 13, width: 0.5 },
  env: [0.02, 0.1, 0.82, 0.08],
  lowpass: { hz: 1500, q: 0.7, keyTrack: 0.35 },
  highpass: 170,
};

/** Tuba: the "oom" of the oom-pah, a saw that blares a little on the attack. */
const TUBA: Patch = {
  wave: 'saw',
  env: [0.012, 0.16, 0.72, 0.08],
  lowpass: { hz: 300, q: 0.9, envHz: 650, envTime: 0.1, keyTrack: 0.6 },
  sub: 0.5,
  highpass: 32,
};

export function coast(): Song {
  const s = new Song({
    id: 'coast',
    name: "Wreckers' Tide",
    bpm: 336,
    beatsPerBar: 6,
    bars: 64,
    key: 'A Dorian in 6/8 (E major at the turns)',
    scale: ['A', 'B', 'C', 'D', 'E', 'F#', 'G', 'G#'],
    lufs: -17,
    fx: { delayBeats: 3, delayFeedback: 0.24, delayLevel: 0.6, reverbSize: 0.72, reverbDamp: 0.55, reverbLevel: 1, lowpassHz: 10000 },
  });

  const Am = chord('A1', 'min', '[A3 C4 E4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const D = chord('D2', 'maj', '[F#3 A3 D4]');
  const Em = chord('E2', 'min', '[G3 B3 E4]');
  const G = chord('G1', 'maj', '[G3 B3 D4]');
  const E = chord('E2', 'maj', '[G#3 B3 E4]');
  const Bm = chord('B1', 'min', '[F#3 B3 D4]');
  const verse = [Am, Am, C, C, D, D, Em, Am];
  const chorus = [Am, G, C, D, Am, G, Em, Am];
  // One chord per bar. The storm's chords sit over a low E (see `storm` below).
  const prog: Chord[] = [
    ...[Am, Am, Am, G],
    ...verse,
    ...chorus,
    ...[C, D, Em, Am, G, Am, D, D],
    ...[C, D, Em, Am, C, D, Em, Em],
    ...[Am, Am, Bm, Bm, C, D, E, E],
    ...verse,
    ...chorus,
    ...[Am, G, D, E],
  ];
  // Storm voicings: parallel triads climbing over the pedal.
  const storm: Record<number, string> = { 37: '[A3 C4 E4]', 38: '[A3 C4 E4]', 39: '[B3 D4 F#4]', 40: '[B3 D4 F#4]', 41: '[C4 E4 G4]', 42: '[D4 F#4 A4]', 43: '[E4 G#4 B4]', 44: '[E4 G#4 B4]' };
  const section = (bar: number) =>
    bar <= 4 ? 'intro' : bar <= 12 ? 'verse' : bar <= 20 ? 'chorus' : bar <= 28 ? 'b1' : bar <= 36 ? 'b2' : bar <= 44 ? 'storm' : bar <= 52 ? 'verse2' : bar <= 60 ? 'chorus2' : 'turn';

  const horn = s.track('horn', CALL_HORN, { gain: 0.24, pan: 0.06, delay: 0.14, reverb: 0.3 });
  const horn2 = s.track('low horn', HORN, { gain: 0.13, pan: -0.22, delay: 0.08, reverb: 0.35 });
  const reed = s.track('squeezebox', SQUEEZEBOX, { gain: 0.16, pan: -0.12, delay: 0.16, reverb: 0.3 });
  const pah = s.track('squeezebox chords', SQUEEZEBOX, { gain: 0.075, pan: 0.18, reverb: 0.25 });
  const harp = s.track('harp', HARP, { gain: 0.115, pan: -0.38, delay: 0.22, reverb: 0.4 }, { gate: 1 });
  const tuba = s.track('tuba', TUBA, { gain: 0.18, reverb: 0.06 });
  const bell = s.track("ship's bell", BELL, { gain: 0.12, pan: 0.4, delay: 0.3, reverb: 0.6 }, { gate: 1 });
  const kick = s.track('stomp', KICK, { gain: 0.3 }, { drum: 'A1' });
  const deck = s.track('deck', TAIKO_SKIN, { gain: 0.2, pan: -0.05, reverb: 0.15 }, { drum: 'C5' });
  const snare = s.track('snare', SNARE, { gain: 0.28, pan: 0.08, reverb: 0.25 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.2, pan: 0.08 }, { drum: 'A3' });
  const shaker = s.track('shaker', SHAKER, { gain: 0.24, pan: 0.32, reverb: 0.2 }, { drum: 'C5' });
  const tom = s.track('tom', TOM, { gain: 0.22, pan: -0.2, reverb: 0.3 }, { drum: 'A2' });
  const crash = s.track('crash', CRASH, { gain: 0.2, pan: -0.1, reverb: 0.4 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.24, reverb: 0.5 }, { drum: 'C5', gate: 1 });

  // Boots on the deck (a thump and the wood), and the clap of the snare.
  const stomp = (bar: number, pattern: string, vel = 1) => {
    kick.grid(bar, pattern, { vel });
    deck.grid(bar, pattern, { vel: vel * 0.9 });
  };
  const clap = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  // The harp's swell: root, fifth, octave and tenth, starting between G3 and F#4.
  const wave = (c: Chord) => {
    let r = c.root;
    while (r < midi('G3')) r += 12;
    return [r, r + 7, r + 12, r + 12 + c.third].map(noteName);
  };
  const fills = new Set([4, 12, 20, 28, 36, 44, 52, 60, 63, 64]);

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const b = low(c);
    const pad = storm[bar] ?? c.pad;

    // Harp: up and back every bar, like the swell; louder where the horn rests.
    if (sec !== 'turn') {
      const vel = sec === 'intro' ? 0.7 + bar * 0.06 : sec === 'b1' || sec === 'storm' ? 0.95 : sec === 'b2' ? 0.85 : 0.75;
      harp.line(bar, seq(pick(wave(c), [0, 1, 2, 3, 2, 1]), 1), { vel });
    }

    // Tuba: dotted quarters in the verse, oom-pah with the octave in the choruses, a pedal E under the storm.
    if (sec === 'intro') tuba.line(bar, bar <= 2 ? `${b.r}:6` : `${b.r}:3 ${b.f}:3`, { vel: bar <= 2 ? 0.6 : 0.85 });
    if (sec === 'verse' || sec === 'b1') tuba.line(bar, `${b.r}:3 ${b.f}:3`, { vel: sec === 'b1' ? 0.85 : 1 });
    if (sec === 'chorus' || sec === 'b2' || sec === 'verse2' || sec === 'chorus2') tuba.line(bar, `${b.r}:2 ${b.o}:1 ${b.f}:2 ${b.o}:1`, { vel: sec === 'b2' ? 0.85 : 1 });
    if (sec === 'storm') tuba.line(bar, 'E2:1> E2:1 E2:1 E2:1> E2:1 E2:1', { vel: 0.8 + (bar - 37) * 0.03 });

    // Squeezebox chords: "oom . pah" in the verse, "oom-pah-pah" from the chorus on, three-against-two in the storm.
    if ((sec === 'intro' && bar >= 3) || sec === 'verse' || sec === 'b2') pah.line(bar, `r:2 ${pad}:1s r:2 ${pad}:1s`, { vel: sec === 'verse' ? 0.85 : 0.7 });
    if (sec === 'chorus' || sec === 'verse2' || sec === 'chorus2') pah.line(bar, `r:1 ${pad}:1s ${pad}:1s r:1 ${pad}:1s ${pad}:1s`, { vel: sec === 'verse2' ? 0.9 : 1 });
    if (sec === 'storm') pah.line(bar, `${pad}:2s> ${pad}:2s ${pad}:2s`, { vel: 0.75 + (bar - 37) * 0.04 });

    // Deck: stomps on the two big beats, the clap on the second; the shaker plays 3/4 in the B section.
    if (sec === 'intro' && bar >= 3) {
      stomp(bar, 'x..x..', 0.75);
      shaker.grid(bar, '.xx.xx', { vel: 0.6 });
    }
    if (sec === 'verse' || sec === 'verse2' || sec === 'chorus' || sec === 'chorus2') {
      stomp(bar, sec === 'verse' ? 'X..x..' : 'X..X..');
      if (!fills.has(bar)) clap(bar, sec === 'verse' ? '...x..' : '...X..', sec === 'verse' ? 0.8 : 0.95);
      shaker.grid(bar, sec === 'verse' ? '.xx.xx' : 'Xxxxxx', { vel: sec === 'verse' ? 0.7 : sec === 'chorus2' ? 0.95 : 0.85 });
    }
    if (sec === 'b1' || sec === 'b2') {
      stomp(bar, 'x..x..', sec === 'b1' ? 0.6 : 0.8);
      if (sec === 'b2' && !fills.has(bar)) clap(bar, '...x..', 0.6);
      shaker.grid(bar, 'x.x.x.', { vel: sec === 'b1' ? 0.75 : 0.9 });
    }
    if (sec === 'storm') {
      stomp(bar, 'X..x..');
      tom.grid(bar, bar < 41 ? 'x..x.x' : 'x.xx.x', { note: bar % 2 ? 'A2' : 'E2', vel: 0.6 + (bar - 37) * 0.05 });
      if (bar < 43) clap(bar, '...x..', 0.8);
      shaker.grid(bar, 'xxxxxx', { vel: 0.8 });
    }
  });

  // The verse: the motif climbs on A, C and D, then the cadence the chorus shares.
  const verseTune = `A4:2 E4:1 A4:2 B4:1 | C5:3 B4:2 A4:1 | C5:2 G4:1 C5:2 D5:1 | E5:3 D5:2 C5:1 |
    D5:2 A4:1 D5:2 E5:1 | F#5:3 E5:2 D5:1 | E5:2 D5:1 B4:2 G4:1 | A4:3 r:1 C5:1 D5:1 |`;
  // The chorus: long shouts a fourth apart, a tumbling run, and the same cadence.
  const chorusTune = `E5:3 A5:3 | G5:2 F#5:1 E5:2 D5:1 | E5:3 C5:3 | D5:3 r:1 C5:1 D5:1 |
    E5:3 A5:3 | B5:2 A5:1 G5:2 D5:1 | E5:2 D5:1 B4:2 G4:1 | A4:3 r:3 |`;
  horn.line(5, verseTune);
  horn.line(13, chorusTune, { vel: 1.05 });
  horn2.line(13, chorusTune, { vel: 0.8, transpose: -12 });

  // B: the squeezebox in three quarter notes a bar (3/4 over 6/8), climbing fourths that fall back a step.
  const bTune = `G4:2 C5:2 B4:2 | A4:2 D5:2 C5:2 | B4:2 E5:2 D5:2 | C5:3 B4:2 A4:1 |`;
  reed.line(21, `${bTune} D5:2 G5:2 F#5:2 | E5:2 A5:2 G5:2 | F#5:3 E5:2 D5:1 | D5:6 |`);
  reed.line(29, `${bTune} C5:2 E5:2 G5:2 | D5:2 F#5:2 A5:2 | G5:3 F#5:2 E5:1 | E5:3 B4:3 |`, { vel: 1.05 });
  // The second time the horn sings with it, a third below.
  horn.line(
    29,
    `E4:2 A4:2 G4:2 | F#4:2 B4:2 A4:2 | G4:2 B4:2 B4:2 | A4:3 G4:2 E4:1 |
     A4:2 C5:2 E5:2 | B4:2 D5:2 F#5:2 | E5:3 D5:2 B4:1 | B4:3 G4:3 |`,
    { vel: 0.85 },
  );

  // Storm: the chorus shout climbs a step every bar or two over the pedal, then runs down into the verse.
  const stormTune = `E4:3 A4:3 | C5:3 A4:3 | F#4:3 B4:3 | D5:3 B4:3 | G4:3 C5:3 | A4:3 D5:3 | B4:3 E5:3 | E5:2 D5:1 C5:2 B4:1 |`;
  horn.line(37, stormTune, { vel: 1.05 });
  horn2.line(37, stormTune, { vel: 0.75, transpose: -12 });

  // Verse and chorus again: a low horn holds the guide tones, then sings thirds; the squeezebox doubles the last chorus.
  horn.line(45, verseTune, { vel: 1.05 });
  horn2.line(45, 'C4:6 | E4:6 | E4:6 | G4:6 | F#4:6 | A4:6 | G4:6 | E4:6 |', { vel: 0.8 });
  horn.line(53, chorusTune, { vel: 1.1 });
  horn2.line(
    53,
    `C5:3 E5:3 | B4:2 A4:1 G4:2 B4:1 | C5:3 A4:3 | F#4:3 r:1 A4:1 B4:1 |
     C5:3 E5:3 | D5:2 C5:1 B4:2 B4:1 | G4:2 F#4:1 G4:2 E4:1 | C5:3 r:3 |`,
    { vel: 0.85 },
  );
  reed.line(53, chorusTune, { vel: 0.6 });

  // Turnaround: heave-ho hits on the big beats, a run up the D chord, a last shout on E while the bell rings.
  horn.line(61, 'E5:3> A4:3 | D5:3> G4:3 | F#4:2 A4:1 D5:2 F#5:1 | E5:3> r:3 |');
  horn2.line(61, 'C4:3> E4:3 | B3:3> D4:3 | D4:2 F#4:1 A4:2 A4:1 | G#4:3> r:3 |', { vel: 0.85 });
  pah.line(61, '[A3 C4 E4]:3s> [A3 C4 E4]:3s | [G3 B3 D4]:3s> [G3 B3 D4]:3s | r:1 [F#3 A3 D4]:1s [F#3 A3 D4]:1s r:1 [F#3 A3 D4]:1s [F#3 A3 D4]:1s | [G#3 B3 E4]:3s> r:3 |');
  tuba.line(61, 'A1:3> E2:3 | G1:3> D2:3 | D2:2 A2:1 F#2:2 A2:1 | E2:3> D2:1 C2:1 B1:1 |');
  harp.line(64, 'G#3:1 B3:1 E4:1 G#4:1 B4:1 E5:1', { vel: 0.8 });
  for (const bar of [61, 62]) {
    stomp(bar, 'X..X..');
    clap(bar, 'X..X..', 0.9);
  }
  stomp(63, 'x..x..');
  shaker.grid(63, 'Xxxxxx', { vel: 0.9 });
  stomp(64, 'X.....');

  // Fills into each new section.
  clap(4, '......x.x.xx', 0.7);
  clap(12, '......x.xxxx', 0.8);
  clap(20, '......x.x.x.', 0.85);
  tom.grid(20, '......x.x.x.', { note: 'E2', vel: 0.8 });
  clap(28, '.........xxx', 0.55);
  clap(36, '......x.xxxx', 0.75);
  tom.grid(36, '......x...x.', { note: 'A2', vel: 0.8 });
  clap(43, 'x.x.x.x.x.x.', 0.6);
  clap(44, 'xxxxxxxxxxxx', 0.8);
  clap(52, '......x.xxxx', 0.85);
  clap(60, '......x.x.xx', 0.9);
  tom.grid(60, '......x.x.x.', { note: 'E2', vel: 0.85 });
  clap(63, '......x.x.xx', 0.85);
  for (const [bar, vel] of [[5, 0.7], [13, 1], [21, 0.6], [37, 0.8], [45, 1.1], [53, 1], [61, 0.9]] as const) crash.line(bar, 'C5:6', { vel });
  swell.line(12, 'r:1 C5:5', { vel: 0.6 });
  swell.line(43, 'r:3 C5:9', { vel: 0.9 });
  swell.line(52, 'r:1 C5:5', { vel: 0.7 });

  // The ship's bell: two strikes at the top and before the turn back, one far away over the B section.
  bell.line(1, 'E5:2 E5:4');
  bell.line(3, 'E5:2 E5:4', { vel: 0.7 });
  bell.line(21, 'E5:6', { vel: 0.7 });
  bell.line(29, 'E5:6', { vel: 0.6 });
  bell.line(64, 'E5:2 E5:4', { vel: 0.9 });

  return s;
}
