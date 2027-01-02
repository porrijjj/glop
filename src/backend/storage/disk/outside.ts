/**
 * Reads files in a folder outside of the project. It can be on a drive that sleeps, is slow or is gone, and the system then lets
 * everybody wait who asks it for anything, also for other files. So each drive only gets one question at a time, and as long as
 * it owes an answer nobody asks it anything else.
 */
import { promises } from 'node:fs';
import { parse } from 'node:path';
import { isHidden } from '#backend/files/below.ts';
import { AWAY, LATE } from '#backend/files/shut.ts';
import type { NotRead, Storage } from '#backend/storage/storage.ts';
import { Disk } from './disk.ts';

export type Listed = Pick<Storage, 'listed' | 'open' | 'places' | 'read' | 'real'>;

/** How long anybody waits for an answer, in milliseconds. */
const MOMENT = 2000;
/** How long a file can say nothing more in the middle of it. */
const SILENT = 30_000;
/** So many files are one question. */
const FEW = 10;

const TOO_LATE: NotRead = { code: LATE };
const isLate = (one: unknown): boolean => one === TOO_LATE;

/** What a drive does right now. */
class Drive {
  #last: Promise<unknown> = Promise.resolve();
  #reading: Promise<unknown> = Promise.resolve();
  /** Whether it owes an answer for longer than anybody waits. */
  #isLate = false;

  /** Asks it once it has answered everybody before. */
  ask<Of>(question: () => Promise<Of>): Promise<Of | NotRead> {
    if (this.#isLate) return Promise.resolve(TOO_LATE);
    let isAsked = false;
    const answer = this.#last.then<Of | NotRead>((): Promise<Of> | NotRead => {
      if (this.#isLate) return TOO_LATE;
      isAsked = true;
      return question();
    });
    this.#last = answer.catch(() => {});
    return this.#within(MOMENT, answer, () => isAsked);
  }

  async #within<Of>(time: number, answer: Promise<Of>, isAsked: () => boolean): Promise<Of | NotRead> {
    const { promise: over, resolve } = Promise.withResolvers<NotRead>();
    const end = setTimeout(() => {
      if (isAsked()) this.#owes(answer);
      resolve(TOO_LATE);
    }, time);
    try {
      return await Promise.race([answer, over]);
    } finally {
      clearTimeout(end);
    }
  }

  #owes(answer: Promise<unknown>): void {
    this.#isLate = true;
    const answered = () => {
      this.#isLate = false;
    };
    answer.then(answered, answered);
  }

  /** Reads one file at a time beside that, since a large one takes long also when nothing is wrong. */
  read(file: (onPiece: () => void) => Promise<NotRead | undefined>): Promise<NotRead | undefined> {
    const read = this.#reading.then(async () => {
      if (this.#isLate) return TOO_LATE;
      const { promise: over, resolve } = Promise.withResolvers<NotRead>();
      const reading = file(() => {
        end.refresh();
      });
      const end = setTimeout(() => {
        this.#owes(reading);
        resolve(TOO_LATE);
      }, SILENT);
      try {
        return await Promise.race([reading, over]);
      } finally {
        clearTimeout(end);
      }
    });
    this.#reading = read.catch(() => {});
    return read;
  }
}

const drives = new Map<string, Drive>();
/** Where drives have no letters, each folder can be one. */
function driveOf(folder: string): Drive {
  const { root } = parse(folder);
  const key = root === '/' ? folder : root.toLowerCase();
  const drive = drives.get(key) ?? new Drive();
  drives.set(key, drive);
  return drive;
}

/** What to say of every file in a folder that isn't on this computer. */
const saysOfAll = (places: readonly string[], why: NotRead) => new Map(places.map((place) => [place, why]));
export const NOWHERE: Listed = {
  listed: (places) => Promise.resolve(saysOfAll(places, { code: AWAY })),
  places: (places) => Promise.resolve(saysOfAll(places, { code: AWAY })),
  real: (places) => Promise.resolve(saysOfAll(places, { code: AWAY })),
  open: () => Promise.resolve({ code: AWAY }),
  read: () => Promise.resolve({ code: AWAY }),
};

const isFolder = (folder: string) =>
  promises.stat(folder).then(
    (one) => one.isDirectory(),
    () => false,
  );

/**
 * Asks a drive for what is in a folder, a few files at a time. While the folder itself isn't there, such as on a drive that
 * somebody took out, nobody knows what became of its files. What is hidden in there counts as not there.
 */
const asking =
  (drive: Drive, folder: string) =>
  async <Of>(
    places: readonly string[],
    ask: (some: readonly string[]) => Promise<ReadonlyMap<string, Of | NotRead>>,
  ): Promise<ReadonlyMap<string, Of | NotRead>> => {
    const isThere = await drive.ask(() => isFolder(folder));
    if (isThere !== true) return saysOfAll(places, isThere === false ? { code: AWAY } : TOO_LATE);
    const found = new Map<string, Of | NotRead>();
    const shown = places.filter((place) => !isHidden(place));
    for (let from = 0; from < shown.length; from += FEW) {
      const some = shown.slice(from, from + FEW);
      const now = await drive.ask(async () => {
        const all: [string, Of | NotRead][] = [];
        for (const one of some) all.push(...(await ask([one])));
        return all;
      });
      const late = saysOfAll(some, TOO_LATE);
      for (const [place, one] of Array.isArray(now) ? now : late) found.set(place, one);
    }
    return found;
  };

/** A folder outside of the project, by its full path. */
export function outsideDisk(folder: string): Listed {
  const [disk, drive] = [new Disk(folder), driveOf(folder)];
  const each = asking(drive, folder);
  return {
    listed: (places) => each(places, disk.listed),
    places: (places) => each(places, disk.places),
    real: (places) => each(places, disk.real),
    open: async (place) => {
      let isOver = false;
      const file = await drive.ask(async () => {
        const open = await disk.open(place);
        if (isOver && !('code' in open)) await open.close(); // nobody waits for it any more
        return open;
      });
      isOver = isLate(file);
      return file;
    },
    read: (place, onPiece) => {
      let isOver = false;
      const read = drive.read((goesOn) =>
        disk.read(place, (piece) => {
          if (isOver) return;
          goesOn();
          onPiece(piece);
        }),
      );
      return read.then((why) => {
        isOver = isLate(why);
        return why;
      });
    },
  };
}
