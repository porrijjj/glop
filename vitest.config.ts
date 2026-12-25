export default {
  // With more it is hardly faster, and takes half as much memory again from everybody else
  // While the computer is busy, a test can take many times as long
  test: { maxWorkers: 8, testTimeout: 20_000, setupFiles: ['backend/files/no-disk-waits.ts'] },
};
