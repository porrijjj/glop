/**
 * Lets reading and replacing a file take turns in this program. Windows refuses to replace one that anybody has open, and a
 * read that goes on aside only ends once this program has a turn for it, so whoever stands still for it waits in vain.
 */
const reads = new Map<string, Set<Promise<unknown>>>();
/** Those that somebody replaces right now, each with when that is over. */
const held = new Map<string, Promise<void>>();

/** Reads a file by its full path, once nobody here replaces it. */
export async function inTurn<Of>(file: string, read: (file: string) => Promise<Of>): Promise<Of> {
  while (held.has(file)) await held.get(file);
  const mine = read(file);
  const all = reads.get(file) ?? new Set();
  reads.set(file, all.add(mine));
  try {
    return await mine;
  } finally {
    all.delete(mine);
    if (all.size === 0) reads.delete(file);
  }
}

/** Waits until nobody here reads any of these files. Nobody begins to before whoever replaces them calls what this gives. */
export async function holdReads(files: readonly string[]): Promise<() => void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  for (const file of files) held.set(file, promise);
  await Promise.allSettled(files.flatMap((file) => [...(reads.get(file) ?? [])]));
  return () => {
    for (const file of files) held.delete(file);
    resolve();
  };
}
