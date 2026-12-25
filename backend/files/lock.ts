/** Lets only one program at a time change a project. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MADE } from './places.ts';

const PATIENCE = 30_000; // no change takes longer than a moment, so somebody else is stuck

/** Where glop puts what it can make again, which Git leaves out. */
export function folderFor(root: string): string {
  const made = join(root, MADE);
  mkdirSync(made, { recursive: true });
  const ignored = join(made, '.gitignore');
  if (!existsSync(ignored)) writeFileSync(ignored, '*\n');
  return made;
}

/** Nobody needs the count once every program has ended, so it doesn't have to outlive the computer losing its power. */
function opened(root: string): DatabaseSync {
  const database = new DatabaseSync(join(folderFor(root), 'lock.db'), { timeout: PATIENCE });
  database.exec('PRAGMA synchronous = OFF');
  return database;
}

const countIn = (database: DatabaseSync) => Number(database.prepare('PRAGMA user_version').get()?.['user_version']);

/** How often a glop was done with changing a project. While it stays the same, none has changed anything. */
export function changesOf(root: string): number {
  const database = opened(root);
  try {
    return countIn(database);
  } finally {
    database.close();
  }
}

/**
 * Does something while nobody else can change the project. The system lets go by itself when a program ends, also when it
 * is stopped in the middle. `work` gets how often others were done before.
 *
 * It is not for waiting inside, so whatever takes long, such as looking at a large file, comes before.
 */
export function locked<Of>(root: string, work: (changes: number) => Of): Of {
  const database = opened(root);
  try {
    database.exec('BEGIN IMMEDIATE');
    const changes = countIn(database);
    try {
      return work(changes);
    } finally {
      database.exec(`PRAGMA user_version = ${changes + 1}; COMMIT`);
    }
  } finally {
    database.close();
  }
}
