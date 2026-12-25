/**
 * Which user somebody is on this computer. No two users have the same ID, so one list is enough for all projects, and two
 * checkouts of one project know the same.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { folderFor, locked } from './lock.ts';
import { id } from './pieces.ts';
import { MADE } from './places.ts';
import { moveTo, writtenOut } from './saving.ts';

const FILE = 'you.json';
const format = z.array(id);

/** `home` is the folder of somebody on this computer. Whatever nobody can read is as if they had never said it. */
function known(home: string): string[] {
  const file = join(home, MADE, FILE);
  if (!existsSync(file)) return [];
  try {
    return format.parse(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    return [];
  }
}

/** The one of these users who uses this computer, if they said so. */
export function youAmong(home: string, team: readonly string[]): string | undefined {
  const all = known(home);
  return team.find((user) => all.includes(user));
}

/** Remembers it in place of any other of this team. */
export function beOneOf(home: string, team: readonly string[], user: string): void {
  locked(home, () => {
    const others = known(home).filter((one) => !team.includes(one));
    const draft = join(folderFor(home), `${FILE}.new`);
    writtenOut(draft, `${JSON.stringify([...others, user])}\n`);
    moveTo(draft, join(home, MADE, FILE));
  });
}
