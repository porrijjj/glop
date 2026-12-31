/**
 * Copies of large files that are finished before anybody has the project, since that can take minutes. A change then only
 * moves them to their place.
 */
import { constants, existsSync, promises, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { flush } from '#backend/files/flushed.ts';
import { newId } from '#backend/files/ids.ts';
import { MADE } from '#backend/files/places.ts';
import { printOf } from '#backend/files/prints.ts';
import { readAll } from '#backend/files/read-on-computer.ts';
import { placeOf, whyCode, whyNot } from '#backend/files/why-not.ts';
import { NotSaved, type ReadyCopy } from '#backend/files/write.ts';

const COPIES = `${MADE}/copies`;
/** No copy takes that long, so whoever made an older one was stopped. */
const LONGEST = 86_400_000;

/** When it was made, and an ID. A copy can have the date of its file, so only the name says that. */
const NAME = /^(\d{13})-[a-z0-9]{10}$/u;
/** Those of this program that a change can still move. They can be old, since a computer can sleep meanwhile. */
const used = new Set<string>();

/** Its full path. */
export const readyAt = (root: string, name: string): string => join(root, COPIES, name);

export async function copyFirst(root: string, source: string): Promise<ReadyCopy> {
  const from = resolve(root, source);
  const name = `${Date.now()}-${newId()}`;
  const [file, called] = [readyAt(root, name), placeOf(root, from)];
  // While another program has it open it stays, until `forgetOld`. By then the change can be saved, so this never fails
  const drop = async () => {
    used.delete(name);
    await promises.rm(file, { force: true, maxRetries: 3 }).catch(() => {});
  };
  used.add(name);
  try {
    await promises.mkdir(join(root, COPIES), { recursive: true });
    await promises.copyFile(from, file);
    await promises.chmod(file, (await promises.stat(file)).mode | constants.S_IWUSR);
    await flush(file);
    const print = await printOf({ read: readAll }, file);
    if ('code' in print) throw new NotSaved(`Nothing was saved because ${whyCode(called, print.code)}`);
    return { name, sha256: print.sha256, drop };
  } catch (error) {
    await drop();
    if (error instanceof NotSaved) throw error;
    throw new NotSaved(`Nothing was saved because ${whyNot(called, error)}`, { cause: error });
  }
}

/** Deletes what a program left that was stopped while it copied. Only while the project is locked. */
export function forgetOld(root: string): void {
  try {
    for (const name of existsSync(join(root, COPIES)) ? readdirSync(join(root, COPIES)) : []) {
      const [, at] = NAME.exec(name) ?? [];
      if (at !== undefined && !used.has(name) && Date.now() - Number(at) > LONGEST)
        rmSync(readyAt(root, name), { force: true });
    }
  } catch {
    // another program has it open, and the next change tries again
  }
}
