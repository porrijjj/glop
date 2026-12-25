/** The one user of this computer. They are the same in every project on it, and never have an account or a password. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { user } from './formats.ts';
import { folderFor, locked } from './lock.ts';
import { id } from './pieces.ts';
import { MADE } from './places.ts';
import { moveTo, writtenOut } from './saving.ts';

const FILE = 'you.json';
const format = z.strictObject({ id, name: user.shape.name, color: user.shape.color.unwrap() });
export type You = Readonly<z.infer<typeof format>>;

/** `home` is the folder of somebody on this computer. While nobody can read the file, it is as if they had never said it. */
export function youOn(home: string): You | undefined {
  const file = join(home, MADE, FILE);
  if (!existsSync(file)) return undefined;
  try {
    return format.parse(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    return undefined;
  }
}

/** Remembers what `work` makes of whoever it was before. */
export const beOn = (home: string, work: (before: You | undefined) => You): You =>
  locked(home, () => {
    const you = work(youOn(home));
    const draft = join(folderFor(home), `${FILE}.new`);
    writtenOut(draft, `${JSON.stringify(you, undefined, 2)}\n`);
    moveTo(draft, join(home, MADE, FILE));
    return you;
  });
