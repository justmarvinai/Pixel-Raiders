/**
 * Regenerates all code-drawn pixel art into public/assets/.
 *   npm run art                 # everything
 *   npm run art -- backdrops    # one generator
 * Generators are deterministic (fixed seeds); outputs are committed.
 */
export {};

const generators: Record<string, () => Promise<{ default: () => Promise<void> | void }>> = {
  backdrops: () => import('./backdrops/index.ts'),
  ui: () => import('./ui/index.ts'),
  title: () => import('./title/index.ts'),
  summon: () => import('./summon/index.ts'),
  story: () => import('./story/index.ts'),
};

const wanted = process.argv.slice(2).filter((a) => a in generators);
for (const name of wanted.length ? wanted : Object.keys(generators)) {
  const t = Date.now();
  await (await generators[name]()).default();
  console.log(`art: ${name} done in ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
