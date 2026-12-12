/** The instrument rack shared by all tracks: chip leads over warmer pads, plucks, bass and a small drum kit. */
import type { Patch } from './synth.ts';

// ------------------------------------------------------------------ leads

/** Main melody voice: a rounded square with a late, gentle vibrato. */
export const LEAD: Patch = {
  wave: 'pulse',
  duty: 0.5,
  env: [0.012, 0.14, 0.74, 0.14],
  vibrato: { rate: 5.4, cents: 13, delay: 0.24 },
  lowpass: { hz: 4200, q: 0.7, envHz: 2400, envTime: 0.12 },
};

/** Thinner, more urgent lead for the fights. */
export const LEAD_BRIGHT: Patch = {
  wave: 'pulse',
  duty: 0.25,
  env: [0.006, 0.1, 0.7, 0.09],
  vibrato: { rate: 5.8, cents: 11, delay: 0.2 },
  lowpass: { hz: 4200, q: 0.7, envHz: 2200, envTime: 0.09 },
};

/** Flute-like voice for calm passages. */
export const FLUTE: Patch = {
  wave: 'tri',
  env: [0.04, 0.12, 0.85, 0.2],
  vibrato: { rate: 4.8, cents: 10, delay: 0.3 },
  lowpass: { hz: 5200, q: 0.6 },
};

/** Narrow pulse that sits under the lead as a second voice. */
export const HARMONY: Patch = {
  wave: 'pulse',
  duty: 0.125,
  env: [0.012, 0.12, 0.7, 0.12],
  vibrato: { rate: 5.2, cents: 8, delay: 0.3 },
  lowpass: { hz: 3000, q: 0.7 },
};

// --------------------------------------------------------- pads and choirs

export const PAD: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 9, width: 0.75 },
  env: [0.45, 0.6, 0.8, 0.9],
  lowpass: { hz: 1500, q: 0.6 },
  highpass: 110,
};

/** Hollow, breathing pad made from a slowly shifting pulse. */
export const PAD_GLASS: Patch = {
  wave: 'pulse',
  duty: 0.4,
  pwm: { depth: 0.18, rate: 0.23 },
  unison: { voices: 2, cents: 7, width: 0.6 },
  env: [0.9, 0.8, 0.85, 1.6],
  lowpass: { hz: 950, q: 0.8 },
  highpass: 90,
};

/** Short chord stab for accents. */
export const STAB: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 11, width: 0.7 },
  env: [0.004, 0.22, 0.25, 0.16],
  lowpass: { hz: 1500, q: 0.9, envHz: 2600, envTime: 0.1 },
  highpass: 140,
};

// ------------------------------------------------------------------ plucks

/** Harp or lute: bright attack that closes quickly. */
export const PLUCK: Patch = {
  wave: 'pulse',
  duty: 0.3,
  env: [0.002, 0.34, 0, 0.26],
  lowpass: { hz: 900, q: 0.9, envHz: 3400, envTime: 0.11, keyTrack: 0.5 },
};

/** Softer, rounder plucked string. */
export const HARP: Patch = {
  wave: 'sine',
  fm: { ratio: 2, index: 1.5, decay: 0.16 },
  env: [0.002, 0.7, 0, 0.55],
};

export const BELL: Patch = {
  wave: 'sine',
  fm: { ratio: 3.5, index: 1.9, decay: 0.45 },
  env: [0.002, 1.7, 0, 1.5],
};

/** High glint used for shimmer arpeggios and water drops. */
export const GLINT: Patch = {
  wave: 'sine',
  fm: { ratio: 4, index: 0.9, decay: 0.08 },
  env: [0.002, 0.2, 0, 0.3],
};

// -------------------------------------------------------------------- bass

/** Round chip bass. */
export const BASS: Patch = {
  wave: 'tri',
  env: [0.005, 0.18, 0.8, 0.07],
  lowpass: { hz: 1400, q: 0.6 },
};

/** Punchier bass with a filter pluck, for the fights. */
export const BASS_DRIVE: Patch = {
  wave: 'pulse',
  duty: 0.5,
  env: [0.004, 0.14, 0.72, 0.05],
  sub: 0.5,
  lowpass: { hz: 420, q: 1.1, envHz: 1300, envTime: 0.08 },
};

/** Long low note that just sits there. A saw, so its overtones still carry it on small speakers. */
export const DRONE: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 6, width: 0.4 },
  env: [1.4, 1, 0.9, 2.4],
  lowpass: { hz: 440, q: 0.6 },
  highpass: 50,
};

// ------------------------------------------------------------------- drums

export const KICK: Patch = { wave: 'sine', env: [0.001, 0.17, 0, 0.08], pitchDrop: { semis: 30, time: 0.045 } };
export const SNARE: Patch = { wave: 'noise', noiseRate: 11000, env: [0.001, 0.13, 0, 0.07], highpass: 700, lowpass: { hz: 5200, q: 0.6 } };
export const SNARE_BODY: Patch = { wave: 'tri', env: [0.001, 0.07, 0, 0.04], pitchDrop: { semis: 9, time: 0.03 } };
export const HAT: Patch = { wave: 'noise', env: [0.001, 0.035, 0, 0.02], highpass: 5200 };
export const HAT_OPEN: Patch = { wave: 'noise', env: [0.001, 0.15, 0, 0.09], highpass: 4800 };
export const SHAKER: Patch = { wave: 'noise', noiseRate: 16000, env: [0.01, 0.05, 0, 0.04], highpass: 3600 };
/** Tuned low drum: timpani in the orchestral tracks, ritual drum in the others. */
export const TIMPANI: Patch = { wave: 'sine', fm: { ratio: 2, index: 1.3, decay: 0.14 }, env: [0.003, 0.55, 0, 0.35], pitchDrop: { semis: 5, time: 0.07 } };
export const TOM: Patch = { wave: 'sine', env: [0.002, 0.2, 0, 0.1], pitchDrop: { semis: 10, time: 0.06 } };
/** Cymbal swell: fades in, then is cut off by the downbeat it leads into. */
export const SWELL: Patch = { wave: 'noise', env: [1.7, 0.1, 0.6, 0.5], highpass: 2600, lowpass: { hz: 6500, q: 0.6 } };
export const CRASH: Patch = { wave: 'noise', env: [0.002, 1.1, 0, 0.6], highpass: 2400, lowpass: { hz: 7000, q: 0.6 } };
/** Low wind: filtered noise that swells and dies away. */
export const WIND: Patch = { wave: 'noise', env: [2.6, 1, 0.7, 3], lowpass: { hz: 520, q: 1.4 }, highpass: 120 };

// ------------------------------------------------------- the epic section

/** Brass lead: a detuned saw whose filter opens on the attack, like a horn section leaning in. */
export const BRASS: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 7, width: 0.45 },
  env: [0.05, 0.3, 0.8, 0.28],
  vibrato: { rate: 5, cents: 8, delay: 0.4 },
  lowpass: { hz: 1500, q: 1, envHz: 2800, envTime: 0.35, keyTrack: 0.35 },
  highpass: 90,
};

/** Softer, rounder horn for calls and long low notes. */
export const HORN: Patch = {
  wave: 'saw',
  unison: { voices: 2, cents: 6, width: 0.3 },
  env: [0.09, 0.35, 0.85, 0.4],
  vibrato: { rate: 4.6, cents: 7, delay: 0.5 },
  lowpass: { hz: 900, q: 0.85, envHz: 1500, envTime: 0.4, keyTrack: 0.3 },
  highpass: 60,
};

/** Low strings playing short bows: the driving ostinato under the theme. */
export const STRINGS: Patch = {
  wave: 'saw',
  unison: { voices: 2, cents: 8, width: 0.5 },
  env: [0.006, 0.13, 0.4, 0.08],
  lowpass: { hz: 1300, q: 0.85, envHz: 2200, envTime: 0.07 },
  highpass: 45,
};

/** Wordless choir: a slowly breathing pulse through a resonant filter that gives it an "ah". */
export const CHOIR: Patch = {
  wave: 'pulse',
  duty: 0.35,
  pwm: { depth: 0.12, rate: 0.31 },
  unison: { voices: 3, cents: 11, width: 0.85 },
  env: [0.55, 0.5, 0.85, 1.3],
  vibrato: { rate: 4.4, cents: 9, delay: 0.45 },
  lowpass: { hz: 1500, q: 2 },
  highpass: 200,
};

/** Big war drum: a long, deep thump. Pair with TAIKO_SKIN for the stick. */
export const TAIKO: Patch = { wave: 'sine', env: [0.001, 0.5, 0, 0.35], pitchDrop: { semis: 15, time: 0.07 } };
export const TAIKO_SKIN: Patch = { wave: 'noise', noiseRate: 4200, env: [0.001, 0.07, 0, 0.05], lowpass: { hz: 1700, q: 0.7 }, highpass: 160 };
