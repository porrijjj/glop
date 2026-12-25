import { defineConfig, type OxlintOverride } from 'oxlint';

/**
 * What each folder may import besides its own files. Another folder is always written from the top, as in
 * `#backend/rules/category.ts`. A new package has to be added here too, so it is always a decision.
 */
const mayImport = {
  calls: ['zod'],
  'backend/rules': ['#types.json', '#schema/*', 'node:crypto', 'node:zlib'], // both only count, and open nothing
  'backend/answers': ['#backend/rules/*', 'node:*'],
  'backend/files': ['#backend/rules/*', 'node:*', 'zod'],
  'backend/cache': ['#backend/files/*', '#backend/rules/*', 'node:*'],
  'backend/extensions': ['#backend/files/*', '#backend/rules/*', 'node:*'],
  'backend/calls': ['#backend/cache/*', '#backend/extensions/*', '#backend/files/*', '#backend/rules/*', '#calls/*'],
  ways: ['#backend/calls/*', '#calls/*', 'node:*'],
  page: ['#calls/*'],
};

const only = (folder: string, allowed: string[]): NonNullable<OxlintOverride['rules']> => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: ['*', ...['./**', `#${folder}/**`, ...allowed].map((one) => `!${one}`)],
          message: `${folder} may only import ${['its own files', ...allowed].join(', ')}. See oxlint.config.ts.`,
        },
      ],
    },
  ],
});

export default defineConfig({
  plugins: ['typescript', 'import', 'unicorn', 'oxc', 'vitest', 'promise'],
  categories: { correctness: 'error', suspicious: 'error', perf: 'error', pedantic: 'error' },
  options: { typeAware: true, denyWarnings: true, reportUnusedDisableDirectives: 'error' },
  ignorePatterns: ['dashboard/', 'backend/rules/formats.ts'],
  rules: {
    'import/no-cycle': 'error',
    'typescript/no-explicit-any': 'error',
    'typescript/no-non-null-assertion': 'error',
    // These only have an opinion about how it looks, and following them makes it longer
    'no-inline-comments': 'off',
    'typescript/prefer-readonly-parameter-types': 'off',
    'typescript/strict-void-return': 'off',
    'unicorn/no-array-callback-reference': 'off',
  },
  overrides: [
    ...Object.entries(mayImport).flatMap(([folder, allowed]) => [
      { files: [`${folder}/**`], rules: only(folder, allowed) },
      { files: [`${folder}/**/*.test.*`], rules: only(folder, [...allowed, 'vitest']) },
    ]),
    // Nothing here reaches the computer without an import either
    { files: ['backend/rules/**'], rules: { 'no-restricted-globals': ['error', 'process', 'fetch', 'globalThis'] } },
    // They read our own schemas and answers, whose form is known
    { files: ['scripts/**', 'backend/answers/**'], rules: { 'typescript/no-unsafe-type-assertion': 'off' } },
  ],
});
