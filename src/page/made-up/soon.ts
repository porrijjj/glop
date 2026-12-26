const LONGEST = 15_000;

/** For tests: waits until this is so. That can take seconds while the computer is busy, so it only gives up when it won't come. */
export async function soon(isSo: () => void, until = performance.now() + LONGEST): Promise<void> {
  try {
    isSo();
  } catch (error) {
    if (performance.now() > until) throw error;
    const { promise, resolve } = Promise.withResolvers<void>();
    setTimeout(resolve, 10);
    await promise;
    await soon(isSo, until);
  }
}
