import type { Language } from './settings';

/**
 * Translations of the game's text. Every line the game shows is written in English in the code and passes
 * through `t` (src/game/text.ts): the English line is its own key and `{name}` marks a value. A translation
 * maps each English line to its own; `npm run text` lists every line in `text/catalog.json` for that.
 * English needs none. Content (champion names, skills, quests...) lives in its data records.
 */
export const TRANSLATIONS: Partial<Record<Language, Record<string, string>>> = {};

/** A line with its values, made where the text cannot be translated yet (the engine); the UI shows it with `say`. */
export interface Line {
  text: string;
  values?: Record<string, string | number>;
}

export const line = (text: string, values?: Line['values']): Line => (values ? { text, values } : { text });
