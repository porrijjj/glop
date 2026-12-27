/**
 * What the app leaves for the next one while it is replaced: where somebody was, which version they should have then, and the
 * IDs of the extensions that are left to update.
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { z } from 'zod';

export const before = z.object({
  version: z.string(),
  search: z.string(),
  hash: z.string(),
  unfinished: z.array(z.string()),
});
export type Before = Readonly<z.infer<typeof before>>;

const file = () => join(app.getPath('userData'), 'update.json');

export function leaveBefore(is: Before): void {
  try {
    writeFileSync(file(), JSON.stringify(is));
  } catch {
    // Such as on a full disk. The next one then starts as always
  }
}

/** Only for the first that starts after it. Without it, or while nobody can read it, the app starts as always. */
export function takeBefore(): Before | undefined {
  try {
    const is = before.parse(JSON.parse(readFileSync(file(), 'utf8')));
    rmSync(file());
    return is;
  } catch {
    return undefined;
  }
}
