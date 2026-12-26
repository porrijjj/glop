/** For the packed app, which not everybody has. */
import config from './vitest.config.ts';

export default { test: { ...config.test, exclude: [], include: ['src/app/*.test.ts'], testTimeout: 60_000 } };
