/** For the packed app, which not everybody has. */
import config from './vitest.config.ts';

export default {
  test: {
    ...config.test,
    exclude: [],
    include: ['src/app/*.test.ts'],
    fileParallelism: false, // there is only one packed app, and some tests change its files
    testTimeout: 60_000,
  },
};
