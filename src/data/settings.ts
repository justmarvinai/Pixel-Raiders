/** Player settings: what a new game starts with and the choices the Settings panel offers. */

/** Languages the game's text comes in. More can follow; see "Text" in docs/ARCHITECTURE.md. */
export const LANGUAGES = [{ id: 'en', name: 'English' }] as const;
export type Language = (typeof LANGUAGES)[number]['id'];

/** The steps of screen shake and of full-screen flashes: off, low and full strength. */
export const STRENGTHS = [
  { value: 0, name: 'Off' },
  { value: 0.5, name: 'Low' },
  { value: 1, name: 'Full' },
] as const;

/**
 * Light graphics, for older computers: the battle is drawn at this share of the screen's
 * resolution (one half keeps the pixel art whole) and at most this many frames a second.
 */
export const LIGHT_GRAPHICS = { resolution: 0.5, fps: 30 } as const;

export const DEFAULT_SETTINGS = {
  speed: 1,
  music: 0.5,
  sfx: 0.7,
  ambience: 0.5,
  muted: false,
  shake: 1,
  flashes: 1,
  damageNumbers: true,
  autoSkills: true,
  tips: true,
  language: 'en' as Language,
  lightGraphics: false,
};
