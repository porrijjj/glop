export default {
  test: {
    // With more it is hardly faster, and takes half as much memory again from everybody else
    maxWorkers: 8,
    // While the computer is busy, a test and cleaning up after it can take many times as long
    testTimeout: 20_000,
    hookTimeout: 20_000,
    setupFiles: ['backend/files/no-disk-waits.ts'],
  },
};
