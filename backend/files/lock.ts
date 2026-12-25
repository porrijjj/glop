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

/**
 * Does something while nobody else can change the project. The system lets go by itself when a program ends, also when it
 * is stopped in the middle.
 *
 * It is not for waiting inside, so whatever takes long, such as looking at a large file, comes before.
 */
export function locked<Of>(root: string, work: () => Of): Of {
  const database = new DatabaseSync(join(folderFor(root), 'lock.db'), { timeout: PATIENCE });
  try {
    database.exec('BEGIN IMMEDIATE');
    return work();
  } finally {
    database.close();
  }
}
