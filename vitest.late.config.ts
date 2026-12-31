/**
 * Runs the tests of the calls again with every project in memory, where each answer comes late. It shows that nothing counts on
 * a disk. `npm run check` leaves it out, since it would take half a minute longer each time.
 */
import { resolve } from 'node:path';
import config from './vitest.config.ts';

/** About a second program or thread, which has a memory of its own, or about what Glopper keeps on this computer. */
const ON_DISK = ['early', 'latest', 'looking-apart', 'using-due', 'home-files'];
/** What a few people do, with a second for each answer. Everywhere else they come in a mixed order, and hardly take longer. */
const A_SECOND = 'src/backend/calls/a-second-late.test.ts';

/** What stands in for a file of that name. */
const alias = ['storage-of', 'keeps-for', 'sample-files', 'sample-shut', 'thread'].map((name) => ({
  find: new RegExp(`^.*/${name}\\.ts$`, 'u'),
  replacement: resolve(`src/backend/storage/memory/${name}.ts`),
}));

const { test } = config;
const setupFiles = [...test.setupFiles, 'scripts/mix-answers.ts'];

export default {
  resolve: { alias },
  test: {
    ...test,
    projects: [
      {
        extends: true,
        test: {
          name: 'mixed',
          setupFiles,
          include: ['src/backend/calls/**/*.test.ts'],
          exclude: ON_DISK.map((name) => `src/backend/calls/${name}.test.ts`),
        },
      },
      {
        extends: true,
        test: {
          name: 'a second',
          setupFiles,
          include: [A_SECOND],
          exclude: [],
          env: { GLOPPER_LATE: '1000' },
          testTimeout: 180_000,
        },
      },
    ],
  },
};
