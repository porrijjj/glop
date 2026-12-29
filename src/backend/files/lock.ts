/** Lets only one program at a time change a project. */
import { existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MADE } from './places.ts';
import { isBusy, isDamaged } from './sqlite.ts';
import { NotSaved } from './write.ts';

export const PATIENCE = 30_000; // no change takes longer than a moment, so somebody else is stuck
/** For whoever can do something else meanwhile and then tries again. */
export const BRIEFLY = 10;

function refuseLink(place: string): void {
  if (lstatSync(place, { throwIfNoEntry: false })?.isSymbolicLink() !== true) return;
  throw new NotSaved(`${place} is a symlink, which is not allowed here. Delete it and try again`);
}

/**
 * Where Glopper puts what it can make again, which Git leaves out. A project from somebody else can bring one too, and
 * through a link there Glopper would write and delete wherever that leads.
 */
export function folderFor(root: string): string {
  const made = join(root, MADE);
  refuseLink(made);
  mkdirSync(made, { recursive: true });
  for (const name of readdirSync(made)) refuseLink(join(made, name));
  const ignored = join(made, '.gitignore');
  if (!existsSync(ignored)) writeFileSync(ignored, '*\n');
  return made;
}

const countIn = (database: DatabaseSync) => Number(database.prepare('PRAGMA user_version').get()?.['user_version']);

function refuseDamaged(database: DatabaseSync, place: string): void {
  try {
    countIn(database);
  } catch (error) {
    if (!isDamaged(error)) throw error;
    throw new NotSaved(`${place} is corrupted. Close all Glopper instances, delete this file, and try again`, {
      cause: error,
    });
  }
}

function opened(root: string, patience: number, name = 'lock'): DatabaseSync {
  const place = join(folderFor(root), `${name}.db`);
  const database = new DatabaseSync(place, { timeout: patience });
  try {
    refuseDamaged(database, place);
    // Nobody needs the count once every program has ended, so it doesn't have to outlive the computer losing its power
    database.exec('PRAGMA synchronous = OFF');
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

/** How often a Glopper was done with changing a project. While it stays the same, none has changed anything. */
export function changesOf(root: string): number {
  const database = opened(root, BRIEFLY);
  try {
    return countIn(database);
  } finally {
    database.close();
  }
}

/** Says that somebody was done with a change, and lets go. By now it can be saved, so this must not look like it was too busy. */
function count(database: DatabaseSync, changes: number): void {
  try {
    database.exec(`PRAGMA busy_timeout = ${PATIENCE}; PRAGMA user_version = ${changes}; COMMIT`);
  } catch (error) {
    throw new NotSaved(
      'Another process interrupted Glopper. Close all Glopper instances and verify whether your change was saved before retrying',
      { cause: String(error) },
    );
  }
}

/**
 * While somebody has it, nobody else can change the project. The system lets go by itself when a program ends, also when it
 * is stopped in the middle. What isn't about a project has one of its own called `name`.
 *
 * It is not for waiting inside for anything but the disk, so whatever takes long, such as looking at a large file, comes
 * before. While somebody else has it, all of this program stands still for as long as `patience`. That is `BRIEFLY` wherever
 * something else in the same program can have it, or both would wait for each other.
 */
export class Lock {
  readonly #database: DatabaseSync;
  /** How often others were done before. */
  readonly changes: number;

  constructor(root: string, patience: number, name?: string) {
    this.#database = opened(root, patience, name);
    try {
      this.#database.exec('BEGIN IMMEDIATE');
      this.changes = countIn(this.#database);
    } catch (error) {
      this.#database.close();
      throw error;
    }
  }

  /** Whoever changed nothing isn't counted, or everybody else would look at all files again for nothing. */
  letGo(isChanged = true): void {
    try {
      if (isChanged) count(this.#database, this.changes + 1);
    } finally {
      this.#database.close();
    }
  }
}

/** Does something while nobody else can change the project, without a stop. */
export function locked<Of>(root: string, work: () => Of, patience: number): Of {
  const lock = new Lock(root, patience);
  try {
    return work();
  } finally {
    lock.letGo();
  }
}

function begins(database: DatabaseSync): boolean {
  try {
    database.exec('BEGIN IMMEDIATE');
    return true;
  } catch (error) {
    if (!isBusy(error)) throw error;
    return false;
  }
}

/** How long it waits before it asks again. */
const PAUSE = 200;

interface Alone<Of> {
  readonly work: () => Promise<Of>;
  /** Hears that somebody else has it. */
  readonly waits?: () => void;
  /** When it gives up, as `performance.now()` counts. Without it, it waits for as long as somebody else takes. */
  readonly until?: number;
}

/** The same for something that takes long, which has a lock of its own called `name`. */
export async function alone<Of>(root: string, name: string, { work, waits, until = Infinity }: Alone<Of>): Promise<Of> {
  const place = join(folderFor(root), `${name}.db`);
  const database = new DatabaseSync(place, { timeout: BRIEFLY });
  try {
    refuseDamaged(database, place);
    if (!begins(database)) {
      waits?.();
      while (!begins(database)) {
        if (performance.now() > until)
          throw new NotSaved(
            `Nothing was saved because another program is using ${place}. Close that program and try again`,
          );
        await new Promise((resolve) => {
          setTimeout(resolve, PAUSE);
        });
      }
    }
    return await work();
  } finally {
    database.close(); // which also lets go
  }
}
