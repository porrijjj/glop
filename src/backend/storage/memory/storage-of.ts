/** Stands in for the `storage-of.ts` of Glopper in tests. What none of them keeps in memory is on the disk. */
import { Disk } from '#backend/storage/disk/disk.ts';
import type { Storage } from '#backend/storage/storage.ts';
import { type Kept, keptAt } from './kept.ts';
import { late, pause } from './late.ts';
import { Memory } from './memory.ts';
import { copyFirst, lineFor } from './turns.ts';

function lateStorage(kept: Kept): Storage {
  const its = new Memory(kept);
  return {
    list: async function* list(folders) {
      await pause();
      const { files, shut, left } = its.list(folders);
      const half = Math.ceil(files.length / 2);
      yield { files: files.slice(half), shut, left };
      await pause();
      yield { files: files.slice(0, half), shut: [], left: [] };
    },
    marks: late(its.marks),
    listed: late(its.listed),
    contents: late(its.contents),
    texts: late(its.texts),
    inside: late(its.inside),
    places: late(its.places),
    real: late(its.real),
    within: late(its.within),
    spots: late(its.spots),
    read: late(its.read),
    open: late(its.open),
    now: late(its.now),
    left: late(its.left),
    settle: late(its.settle),
    changes: late(its.changes),
    isChanging: late(its.isChanging),
    copyFirst: late((source) => copyFirst(kept, source)),
    line: () => lineFor(kept),
    listen: late((listener) => {
      const { isUpToDate, isElsewhere, close } = its.listen(listener);
      return { isUpToDate: late(isUpToDate), isElsewhere: late(isElsewhere), close };
    }),
  };
}

export function storageOf(folder: string): Storage {
  const [kept, inside] = keptAt(folder) ?? [];
  return kept && inside === '' ? lateStorage(kept) : new Disk(folder);
}
