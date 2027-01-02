/** Stands in for the `storage-of.ts` of Glopper in tests. What none of them keeps in memory is on the disk. */
import { Disk } from '#backend/storage/disk/disk.ts';
import type { Listener, Listening, Storage } from '#backend/storage/storage.ts';
import { type Kept, keptAt } from './kept.ts';
import { late, pause } from './late.ts';
import { Memory } from './memory.ts';
import { copyFirst, lineFor } from './turns.ts';
import { below } from './whole.ts';

/** What somebody hears comes late too, one after the other. So the last of many changes is heard long after it was made. */
function listenLate(its: Memory, listener: Listener): Listening {
  let told = Promise.resolve();
  const { isUpToDate, isElsewhere, close } = its.listen({
    ...listener,
    onNews: (place, isMoved) => {
      const before = told;
      told = (async () => {
        await before;
        await pause();
        if (isUpToDate()) listener.onNews(place, isMoved);
      })();
    },
  });
  return {
    isUpToDate: late(async () => {
      await told;
      return isUpToDate();
    }),
    isElsewhere: late(isElsewhere),
    close,
  };
}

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
    below: late((folders) => below(kept, folders)),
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
    listen: late((listener) => listenLate(its, listener)),
  };
}

export function storageOf(folder: string): Storage {
  const [kept, inside] = keptAt(folder) ?? [];
  return kept && inside === '' ? lateStorage(kept) : new Disk(folder);
}
