export default {
  // While the computer is busy, a test can take many times as long
  test: { testTimeout: 20_000, setupFiles: ['backend/files/no-disk-waits.ts'] },
};
