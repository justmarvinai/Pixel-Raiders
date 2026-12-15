import type { Language } from './settings';

/**
 * Translations of the game's text. Every line the game shows is written in English where it is used and passes
 * through `t` (src/game/text.ts) when it is shown: the English line is its own key and `{name}` marks a value.
 * Content (champion names, skills, quests...) lives in its data records and is passed through `t` by the UI.
 *
 * English needs no translation. To add a language: create src/data/lang/<id>.json holding `{}`, run
 * `npm run text` (it fills the file with every line, empty, and keeps src/data/lang/catalog.json, the list of
 * every line and where it is used), translate the lines, then import the file here and add the language to
 * LANGUAGES in settings.ts. A line left empty stays in English.
 */
export const TRANSLATIONS: Partial<Record<Language, Record<string, string>>> = {};

/** A line with its values, made where the text cannot be translated yet (the engine); the UI shows it with `say`. */
export interface Line {
  text: string;
  values?: Record<string, string | number>;
}

export const line = (text: string, values?: Line['values']): Line => (values ? { text, values } : { text });
