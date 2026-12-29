/** The files that only the app has, in the folder where Electron keeps its own. Nobody would miss one that can't be read or saved. */
import { access, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { app } from 'electron';
import type { z } from 'zod';

const placeOf = (name: string) => join(app.getPath('userData'), name);

export const isThere = (file: string): Promise<boolean> =>
  access(file).then(
    () => true,
    () => false,
  );

/** None when there is none, and while nobody can read it. */
export async function ownFile<Of>(name: string, shape: z.ZodType<Of>): Promise<Of | undefined> {
  try {
    return shape.parse(JSON.parse(await readFile(placeOf(name), 'utf8')));
  } catch {
    return undefined;
  }
}

export const forgetOwn = (name: string): Promise<void> => rm(placeOf(name), { force: true });

const TRIES = 20;
const PAUSE = 50;

/** There is never half of one, also when the power goes out. Whoever asks waits until the one before is saved. */
export async function saveOwn(name: string, says: object): Promise<void> {
  const [file, draft] = [placeOf(name), placeOf(`${name}.new`)];
  await writeFile(draft, JSON.stringify(says), { flush: true });
  for (let tries = 1; ; tries += 1)
    try {
      await rename(draft, file);
      return;
    } catch (error) {
      if (tries === TRIES) throw error;
      await pause(PAUSE); // Windows refuses while someone has it open
    }
}
