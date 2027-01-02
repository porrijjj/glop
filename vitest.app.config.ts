/** For the packed app, which not everybody has. */
import config from './vitest.config.ts';

// It would win over `fileParallelism`, and the files would change the one packed app at the same time
delete process.env['VITEST_MAX_WORKERS'];

export default {
  test: {
    ...config.test,
    exclude: [],
    include: ['src/app/*.test.ts'],
    fileParallelism: false, // there is only one packed app, and some tests change its files
  },
};
