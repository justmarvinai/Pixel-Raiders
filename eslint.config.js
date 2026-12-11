import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

// Layering: data <- engine <- game <- (render, audio, ui). See docs/ARCHITECTURE.md.
const restrict = (patterns, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }],
});

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'public', 'assets', '.shots'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  {
    files: ['src/data/**'],
    rules: restrict(['@/engine/*', '@/game/*', '@/render/*', '@/ui/*', '@/audio/*'], 'data must not import other layers'),
  },
  {
    files: ['src/engine/**'],
    rules: {
      ...restrict(['@/game/*', '@/render/*', '@/ui/*', '@/audio/*', 'pixi.js', 'react', 'zustand'], 'engine must stay pure'),
      'no-restricted-properties': ['error',
        { object: 'Math', property: 'random', message: 'Use the seeded Rng.' },
        { object: 'Date', property: 'now', message: 'Engine must be deterministic.' }],
    },
  },
  {
    files: ['src/game/**'],
    rules: restrict(['@/ui/*'], 'game must not import ui'),
  },
  {
    files: ['tools/**', '*.config.*'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly', Buffer: 'readonly' } },
  },
);
