/** A disk that keeps whoever saves waiting, for tests. */
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

type Fsync = (file: number, done: (error: NodeJS.ErrnoException | null) => void) => void;

function put(fsync: Fsync): void {
  Object.assign(fs, { fsync });
  syncBuiltinESMExports();
}

/** From here on nothing gets to the disk before `letGo`. `waiting` is how many files are on their way there. */
export function busyDisk(): { readonly waiting: () => number; readonly letGo: () => void } {
  const { fsync } = fs;
  const all: (() => void)[] = [];
  put((_, done) => {
    all.push(() => {
      done(null);
    });
  });
  const letGo = () => {
    put(fsync);
    for (const go of all.splice(0)) go();
  };
  return { waiting: () => all.length, letGo };
}

/** Holds back the first read of a file called `name` until somebody else has read it too. Gives what ends that. */
export function firstReadLast(name: string): () => void {
  const { readFile } = fs.promises;
  const other = Promise.withResolvers<void>();
  let count = 0;
  const reads: (...takes: Parameters<typeof readFile>) => Promise<unknown> = async (file, how) => {
    if (typeof file !== 'string' || !file.endsWith(name)) return readFile(file, how);
    count += 1;
    if (count === 1) await other.promise;
    const text = await readFile(file, how);
    other.resolve();
    return text;
  };
  Object.assign(fs.promises, { readFile: reads });
  return () => {
    Object.assign(fs.promises, { readFile });
  };
}
