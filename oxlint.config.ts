import { defineConfig, type OxlintOverride } from 'oxlint';
import { DISK, diskUsers, isStored } from './scripts/disk-users.ts';

/**
 * What each folder may import besides its own files. Another folder is always written from the top, without `src`, as in
 * `#backend/rules/category.ts`. A new package has to be added here too, so it is always a decision. A folder that isn't
 * here may import nothing.
 */
const ICONS = '#calls/shapes/icons.ts';
const ADDRESS = '#calls/shapes/address.ts';
const LINK = '#calls/shapes/record-link.ts';
/** What saved files say the same way as calls. */
const SAVED = ['#calls/page-says.ts', '#calls/shapes/program.ts', '#calls/shapes/written.ts'];
const mayImport = {
  'src/calls': ['marked', 'zod'], // the first for what every text leads to, which the page and the cache have to read the same way
  'src/backend/rules': [ADDRESS, ICONS, LINK, '#calls/option.ts', 'ajv/dist/2020.js', 'node:crypto', 'node:zlib'], // the last two only count, and open nothing
  'src/backend/cases': ['#backend/rules/**', 'node:*'],
  'src/backend/files': ['#package.json', ADDRESS, ICONS, LINK, ...SAVED, '#backend/rules/**', 'node:*', 'zod'],
  'src/backend/cache': [ICONS, LINK, '#backend/files/**', '#backend/rules/**', '#backend/storage/*', 'node:*'],
  'src/backend/storage': ['#backend/files/**', 'node:*', 'zod'],
  'src/backend/extensions': ['#backend/files/**', '#backend/rules/**', '#backend/storage/*', 'node:*', 'zod'],
  'src/backend/calls': [
    '#backend/cache/**',
    '#backend/extensions/**',
    '#backend/files/**',
    '#backend/rules/**',
    '#backend/storage/*',
    '#calls/**',
  ],
  'src/ways': [
    '#backend/calls/**',
    '#calls/**',
    '@trpc/server',
    '@trpc/server/adapters/ws',
    'node:*',
    'node:*/*',
    'ws',
    'zod',
  ],
  'src/page': [
    '#page/*',
    '@tailwindcss/vite',
    '@tanstack/react-query',
    '@vitejs/plugin-react',
    '#calls/shapes/*',
    'node:*',
    'react',
    'react-dom/client',
    'vite',
  ],
  'src/page/*': [], // a folder there that has no row of its own
  'src/page/data': [
    '#calls/**',
    '@tanstack/react-query',
    '@trpc/client',
    '@trpc/server',
    '@trpc/tanstack-react-query',
    'emojibase-data/en/compact.json',
    'react',
    'zod',
  ],
  'src/page/pieces': ['#calls/shapes/*', 'marked', 'prosemirror-*', 'react'],
  'src/page/viewer': ['#calls/shapes/*', '#page/pieces/*', 'react', 'react-dom'], // it puts the buttons of a file into what is above it
  'src/page/views': [
    '#calls/shapes/*',
    '#page/data/*',
    '#page/pieces/*',
    '#page/viewer/*',
    '@tanstack/react-virtual',
    'react',
  ],
  'src/page/pages': [
    '#calls/shapes/*',
    '#page/data/*',
    '#page/pieces/*',
    '#page/viewer/*',
    '#page/views/*',
    '@tanstack/react-query',
    'react',
  ],
  // Lets the page's own tests ask Glopper itself, and start each as in a new window
  'src/page/testing': ['#backend/**', '#calls/**', '#scripts/example.ts', '#ways/**', 'node:*', 'vitest'],
  // Glopper hands a type the bytes of its file, so it opens nothing. What draws it has only what every extension is
  // promised.
  'extensions/*': ['#backend/files/type-code.ts', 'marked', 'zod'],
  'extensions/*/page': [
    '#page/for-extensions.ts',
    '@shikijs/*',
    '@shikijs/langs/*',
    'react',
    'three',
    'three/addons/**',
    'zod',
  ],
  // It shows all pieces and every shared size and color
  'extensions/look-dev/page': ['#page/for-pieces.ts', '#page/styles/names.css?raw', 'react'],
  'example/extensions/*/page': ['glopper/page', 'react'],
  // The window stands still for as long as its process waits, so whatever here touches the disk or Glopper gives a promise
  'src/app': [
    '#calls/app.ts',
    '#page/styles/names.css?raw',
    '#scripts/home.ts',
    '#scripts/made.ts',
    '#scripts/named-colors.ts',
    '#ways/for-app.ts',
    'electron',
    'electron-updater',
    'node:crypto', // which only counts, and opens nothing
    'node:fs/promises',
    'node:path',
    'node:stream/promises',
    'node:timers/promises',
    'node:util',
    'zod',
  ],
  // Drives the packed app from outside
  'src/app/testing': ['#ways/for-app.ts', 'node:*', 'node:*/*', 'zod'],
  scripts: [
    '#.oxfmtrc.json',
    '#package.json',
    '#backend/**',
    '#calls/**',
    '#extensions/look-dev/page/order.ts', // which pieces belong together
    '#page/sharing.ts',
    '#ways/**',
    'node:*',
    'oxfmt',
    'sharp',
    'vite',
    'vitest',
    'yaml',
  ],
};

/** What people run gets it from one file only. */
const PROGRAMS = { name: 'node:child_process', message: 'Take it from src/backend/files/starting.ts, which says why.' };

const only = (
  folder: string,
  allowed: string[],
  { isTest = false, startsPrograms = false, usesDisk = false } = {},
): NonNullable<OxlintOverride['rules']> => ({
  'no-restricted-imports': [
    'error',
    {
      paths: isTest ? [] : [...(startsPrograms ? [] : [PROGRAMS]), ...(isStored(folder) && !usesDisk ? DISK : [])],
      patterns: [
        {
          group: [
            '*',
            ...['./**', `#${folder.replace(/^src\//u, '')}/**`, ...allowed].map((one) => `!${one}`),
            '**/../**',
            ...(isTest ? [] : ['**/testing/**']),
          ],
          message: `${folder} may only import ${['its own files', ...allowed].join(', ')}. Only tests may import testing. See oxlint.config.ts.`,
        },
      ],
    },
  ],
});

/** The only classes with a number in them. Whether there is such a name is checked by itself. */
const NUMBERED = [
  '(?:[mp][xytrbl]?|ends|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|right|bottom|left|scroll-[mp][xytrbl]?)-[0-6]',
  '(?:min-|max-)?[wh]-(?:control-|icon-)?[0-6]',
  '(?:min-|max-)?[wh]-[1-5]/[2-5]',
  '(?:text|font|leading|shadow|icon)-[1-4]',
  'rounded(?:-[trbl]{1,2})?-[1-3]',
  'flex-1',
  'grid-cols-[1-5]',
].join('|');

/** Any other number, and a value in brackets, stands for something that has no name. */
const UNNAMED = {
  pattern: `^(?!(?:.*:)?-?(?:[a-z-]+|${NUMBERED})$)`,
  message: 'Use a name from styles/names.css. Ask before adding one.',
};

/** How the page reaches Glopper and what it keeps in the browser. Only `src/page/data` does either. */
const OUTSIDE = ['fetch', 'WebSocket', 'EventSource', 'XMLHttpRequest', 'localStorage', 'sessionStorage', 'indexedDB'];

/** The page's own tests get their answers from Glopper itself. */
const inTests = (folder: string) =>
  folder.startsWith('src/page/')
    ? ['vitest', 'node:*', 'react-dom', 'react-dom/client', '#page/testing/*']
    : ['vitest', ...(folder === 'src/app' ? ['node:*'] : []), ...(isStored(folder) ? ['#backend/storage/**'] : [])];

export default defineConfig({
  plugins: ['typescript', 'import', 'unicorn', 'oxc', 'vitest', 'promise', 'react', 'jsx-a11y'],
  categories: { correctness: 'error', suspicious: 'error', perf: 'error', pedantic: 'error' },
  jsPlugins: ['eslint-plugin-better-tailwindcss'],
  settings: { 'better-tailwindcss': { entryPoint: 'src/page/style.css' } },
  options: { typeAware: true, denyWarnings: true, reportUnusedDisableDirectives: 'error' },
  rules: {
    ...only('A folder without a row', []),
    'import/no-cycle': 'error',
    // Also none of `import('…')` as a type, which the rule above doesn't see
    'typescript/consistent-type-imports': 'error',
    'typescript/no-explicit-any': 'error',
    'typescript/no-non-null-assertion': 'error',
    // These only have an opinion about how it looks, and following them makes it longer
    'no-inline-comments': 'off',
    'typescript/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    'no-await-in-loop': 'off', // whoever writes one means one after another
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
    // It takes a worker for a window, and only a window has an origin
    'unicorn/require-post-message-target-origin': 'off',
  },
  overrides: [
    { files: ['*.config.ts'], rules: { 'no-restricted-imports': 'off' } },
    ...Object.entries(mayImport).flatMap(([folder, allowed]) => [
      { files: [`${folder}/**`], rules: only(folder, allowed, { startsPrograms: folder === 'scripts' }) },
      { files: [`${folder}/**/*.test.*`], rules: only(folder, [...allowed, ...inTests(folder)], { isTest: true }) },
    ]),
    ...Object.entries(mayImport)
      .filter(([folder]) => isStored(folder))
      .map(([folder, allowed]) => ({
        files: diskUsers(folder),
        excludeFiles: ['**/*.test.*'],
        rules: only(folder, [...allowed, '#backend/storage/disk/*'], { usesDisk: true }),
      })),
    {
      files: ['src/page/**/*.tsx'], // an extension has a style of its own
      rules: {
        'better-tailwindcss/no-unknown-classes': 'error',
        'better-tailwindcss/no-conflicting-classes': 'error',
        // Sizes and colors have names in `src/page/styles`, and nothing else is used
        'better-tailwindcss/no-restricted-classes': ['error', { restrict: [UNNAMED] }],
      },
    },
    {
      files: ['src/backend/files/starting.ts'],
      rules: only('src/backend/files', mayImport['src/backend/files'], { startsPrograms: true }),
    },
    // How far down or in a row is, how large a file is, how much of a bar is filled and where a spot is can't have a name
    {
      files: ['src/page/**/*.tsx', 'extensions/**/*.tsx'],
      excludeFiles: [
        'src/page/views/lines.tsx',
        'src/page/views/list-side.tsx',
        'src/page/pieces/fitted.tsx',
        'src/page/pieces/progress.tsx',
        'src/page/pieces/row.tsx',
        'src/page/pieces/spots.tsx',
        'src/page/pieces/table.tsx',
        'src/page/pieces/time-bar.tsx',
        'src/page/pieces/to-top.tsx',
        'src/page/viewer/side-bar.tsx',
        'src/page/viewer/twin.tsx',
        'extensions/look-dev/page/{styles,components/resize-edge}.tsx',
        'extensions/text-files/page/{chunks,lines,table}.tsx',
      ],
      rules: { 'react/forbid-dom-props': ['error', { forbid: ['style'] }] },
    },
    {
      files: ['src/page/**', 'extensions/**'],
      excludeFiles: ['src/page/data/**', 'src/page/testing/**', '**/*.test.*'],
      rules: { 'no-restricted-globals': ['error', ...OUTSIDE] },
    },
    // Their rows stand in boxes that measure them, which no `table` or `ul` can hold
    {
      files: [
        'src/page/pieces/table.tsx',
        'src/page/pieces/row.tsx',
        'src/page/views/list.tsx',
        'extensions/text-files/page/table.tsx',
      ],
      rules: { 'jsx-a11y/prefer-tag-over-role': 'off' },
    },
    // Nothing here reaches the computer without an import either
    {
      files: ['src/backend/rules/**'],
      rules: { 'no-restricted-globals': ['error', 'process', 'fetch', 'globalThis'] },
    },
    // Written by hand without types, as people write their own
    {
      files: ['example/extensions/**'],
      rules: Object.fromEntries(
        ['argument', 'assignment', 'call', 'member-access', 'return'].map((one) => [
          `typescript/no-unsafe-${one}`,
          'off',
        ]),
      ),
    },
    // They read our own files, whose form is known
    {
      files: ['scripts/**', 'src/backend/cases/**', 'src/page/**/*.test.ts'],
      rules: { 'typescript/no-unsafe-type-assertion': 'off' },
    },
  ],
});
