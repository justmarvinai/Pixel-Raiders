/**
 * Every line of text the game shows, for translators.
 *
 *   npm run text
 *
 * Writes src/data/lang/catalog.json: each English line with the files that use it. Lines in code are found
 * by their t(), tn(), <T text> and line() calls (src/game/text.ts, src/ui/text.tsx, src/data/text.ts); lines
 * of content by walking the records in src/data (names, descriptions, lore, tour texts...).
 *
 * A translation is a file src/data/lang/<language>.json mapping English lines to translated ones. This tool
 * adds the lines it is missing (empty, to fill in) and lists the lines it holds that the game no longer uses.
 * Then register the file in TRANSLATIONS (src/data/text.ts) and the language in LANGUAGES (src/data/settings.ts).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const LANG = path.join(SRC, 'data', 'lang');
const rel = (file: string) => path.relative(ROOT, file).split(path.sep).join('/');

const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return files(full);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$|\.d\.ts$/.test(e.name) ? [full] : [];
  });

const found = new Map<string, Set<string>>();
const add = (text: string, where: string) => {
  if (!text.trim()) return;
  if (!found.has(text)) found.set(text, new Set());
  found.get(text)!.add(where);
};

// ------------------------------------------------------------------ lines in code

/** The string literal that starts at `i` (a quote), unescaped, and where it ends. */
function literal(src: string, i: number): { text: string; end: number } | null {
  const q = src[i];
  if (q !== "'" && q !== '"') return null;
  let out = '';
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j];
    if (c === '\\') {
      const n = src[++j];
      out += n === 'n' ? '\n' : n === 't' ? '\t' : n;
    } else if (c === q) return { text: out, end: j + 1 };
    else out += c;
  }
  return null;
}

/** The arguments of the call whose `(` is at `open`, as source text, split at its top-level commas. */
function args(src: string, open: number): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = open + 1;
  for (let j = open + 1; j < src.length; j++) {
    const c = src[j];
    if (c === "'" || c === '"' || c === '`') {
      const end = c === '`' ? src.indexOf('`', j + 1) : literal(src, j)?.end;
      if (end === undefined || end < 0) break;
      j = (c === '`' ? end : end - 1) as number;
    } else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) {
        out.push(src.slice(start, j).trim());
        return out;
      }
      depth--;
    } else if (c === ',' && depth === 0) {
      out.push(src.slice(start, j).trim());
      start = j + 1;
    }
  }
  return out;
}

const plain = (arg: string | undefined) => (arg ? literal(arg, 0) : null);

for (const file of files(SRC)) {
  if (file.startsWith(path.join(SRC, 'data'))) continue;
  const src = fs.readFileSync(file, 'utf8');
  const where = rel(file);
  for (const m of src.matchAll(/(?<![\w.$])(t|tn|line)\(/g)) {
    const a = args(src, m.index + m[0].length - 1);
    const texts = m[1] === 'tn' ? [a[1], a[2]] : [a[0]];
    for (const arg of texts) {
      const lit = plain(arg);
      if (lit && lit.end === arg!.length) add(lit.text, where);
    }
  }
  for (const m of src.matchAll(/<T\s+text=(\{\s*)?(['"])/g)) {
    const lit = literal(src, m.index + m[0].length - 1);
    if (lit) add(lit.text, where);
  }
}

// ------------------------------------------------------------------ lines of content

/** Fields of data records that hold text the game shows. */
const TEXT_KEYS = new Set(['name', 'title', 'text', 'desc', 'lore', 'hint', 'label', 'minor', 'plural', 'pointsText', 'subtitle', 'tagline', 'quote', 'line', 'lines', 'caption', 'note', 'tip', 'done', 'sub', 'boons']);
/** Exports that map ids to text: every string in them is shown. */
const TEXT_MAPS = new Set(['STARTER_NOTES', 'SLOT_NAMES']);

function walk(value: unknown, where: string, key: string | null, seen: Set<object>) {
  if (typeof value === 'string') {
    if (key && TEXT_KEYS.has(key)) add(value, where);
    return;
  }
  if (typeof value !== 'object' || value === null || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) for (const v of value) walk(v, where, key, seen);
  else for (const [k, v] of Object.entries(value)) walk(v, where, k, seen);
}

/** Data files without text the player reads (their `title` is a music id). */
const NO_TEXT = new Set(['fx.ts']);

const seen = new Set<object>();
for (const file of files(path.join(SRC, 'data')).filter((f) => !NO_TEXT.has(path.basename(f)))) {
  const mod: Record<string, unknown> = await import(pathToFileURL(file).href);
  for (const [name, value] of Object.entries(mod)) {
    if (TEXT_MAPS.has(name)) for (const text of Object.values(value as Record<string, string>)) add(text, rel(file));
    else walk(value, rel(file), null, seen);
  }
}

// ------------------------------------------------------------------ write

const catalog = Object.fromEntries([...found.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([text, where]) => [text, [...where].sort()]));
fs.mkdirSync(LANG, { recursive: true });
fs.writeFileSync(path.join(LANG, 'catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`${found.size} lines in src/data/lang/catalog.json`);

for (const name of fs.readdirSync(LANG).filter((f) => f.endsWith('.json') && f !== 'catalog.json')) {
  const file = path.join(LANG, name);
  const lines: Record<string, string> = JSON.parse(fs.readFileSync(file, 'utf8'));
  const missing = [...found.keys()].filter((k) => !(k in lines));
  const unused = Object.keys(lines).filter((k) => !found.has(k));
  for (const k of missing) lines[k] = '';
  fs.writeFileSync(file, `${JSON.stringify(lines, null, 2)}\n`);
  const empty = Object.values(lines).filter((v) => !v).length;
  console.log(`${name}: ${missing.length} new lines added, ${empty} to translate${unused.length ? `, ${unused.length} no longer used:` : ''}`);
  for (const k of unused) console.log(`  - ${k}`);
}
