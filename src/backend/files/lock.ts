/** Where Glopper keeps what it can make again, and how only one program at a time does something there. */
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

/** The number that is in such a database. It is there even when nothing else is. */
export const countIn = (database: DatabaseSync) =>
  Number(database.prepare('PRAGMA user_version').get()?.['user_version']);

export function refuseDamaged(database: DatabaseSync, place: string): void {
  try {
    countIn(database);
  } catch (error) {
    if (!isDamaged(error)) throw error;
    throw new NotSaved(`${place} is corrupted. Close all Glopper instances, delete this file, and try again`, {
      cause: error,
    });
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
