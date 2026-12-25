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
  page: [
    '#page/*',
    '@tailwindcss/vite',
    '@tanstack/react-query',
    '@vitejs/plugin-react',
    'react',
    'react-dom/client',
    'vite',
  ],
  'page/data': [
    '#calls/**',
    '@tanstack/react-query',
    '@trpc/client',
    '@trpc/server',
    '@trpc/tanstack-react-query',
    'react',
    'zod',
  ],
  'page/pieces': ['#calls/shapes/*', 'react'],
  'page/views': ['#calls/shapes/*', '#page/data/*', '#page/pieces/*', '@tanstack/react-virtual', 'react'],
  'page/pages': [
    '#calls/shapes/*',
    '#page/data/*',
    '#page/pieces/*',
    '#page/views/*',
    '@tanstack/react-query',
    'react',
  ],
  'page/made-up': ['#calls/**', '@trpc/server', '@trpc/server/adapters/ws', 'node:*', 'ws', 'zod'],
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

/** A value in brackets, or a bare number where the theme has no names. */
const UNNAMED = {
  pattern: String.raw`^(?:.*:)?-?(?:[\w-]+-\[.*\]|\[.*\]|(?:z|opacity|duration|delay|border|outline|ring|stroke|scale|rotate|grid-cols|line-clamp)-\d+)$`,
  message: 'Use a name from style.css. Ask before adding one.',
};

/** The page's own tests run against the made-up answers. */
const inTests = (folder: string) => (folder.startsWith('page/') ? ['vitest', 'node:*', '#page/made-up/*'] : ['vitest']);

export default defineConfig({
  plugins: ['typescript', 'import', 'unicorn', 'oxc', 'vitest', 'promise', 'react', 'jsx-a11y'],
  categories: { correctness: 'error', suspicious: 'error', perf: 'error', pedantic: 'error' },
  jsPlugins: ['eslint-plugin-better-tailwindcss'],
  settings: { 'better-tailwindcss': { entryPoint: 'page/style.css' } },
  options: { typeAware: true, denyWarnings: true, reportUnusedDisableDirectives: 'error' },
  ignorePatterns: ['dashboard/', 'backend/rules/formats.ts'],
  rules: {
    'import/no-cycle': 'error',
    'typescript/no-explicit-any': 'error',
    'typescript/no-non-null-assertion': 'error',
    // These only have an opinion about how it looks, and following them makes it longer
    'no-inline-comments': 'off',
    'typescript/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    'typescript/prefer-readonly-parameter-types': 'off',
    // `String` makes text of a closed ID
    'typescript/no-base-to-string': ['error', { ignoredTypeNames: ['Closed', 'URLSearchParams'] }],
    'typescript/strict-void-return': 'off',
    // From before JSX needed no import
    'react/react-in-jsx-scope': 'off',
    'react/jsx-filename-extension': ['error', { extensions: ['.tsx'] }],
    // What draws a line or a heading is given to the piece that knows where it stands
    'react/no-unstable-nested-components': ['error', { allowAsProps: true }],
    'unicorn/no-array-callback-reference': 'off',
  },
  overrides: [
    ...Object.entries(mayImport).flatMap(([folder, allowed]) => [
      { files: [`${folder}/**`], rules: only(folder, allowed) },
      { files: [`${folder}/**/*.test.*`], rules: only(folder, [...allowed, ...inTests(folder)]) },
    ]),
    {
      files: ['page/**/*.tsx'],
      rules: {
        'better-tailwindcss/no-unknown-classes': 'error',
        'better-tailwindcss/no-conflicting-classes': 'error',
        // Sizes and colors have names in style.css, and nothing else is used
        'better-tailwindcss/no-restricted-classes': ['error', { restrict: [UNNAMED] }],
      },
    },
    // How far down a row is can't have a name
    {
      files: ['page/**/*.tsx'],
      excludeFiles: ['page/views/lines.tsx'],
      rules: { 'react/forbid-dom-props': ['error', { forbid: ['style'] }] },
    },
    // Nothing here reaches the computer without an import either
    { files: ['backend/rules/**'], rules: { 'no-restricted-globals': ['error', 'process', 'fetch', 'globalThis'] } },
    // They read our own schemas and answers, whose form is known
    {
      files: ['scripts/**', 'backend/answers/**', 'page/**/*.test.ts'],
      rules: { 'typescript/no-unsafe-type-assertion': 'off' },
    },
  ],
});
