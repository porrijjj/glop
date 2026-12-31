/** The texts in the own folder of whoever uses this computer. Nobody else can read them. */
import { promises, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { flush } from '#backend/files/flushed.ts';
import { alone, folderFor, PATIENCE } from '#backend/files/lock.ts';
import { moveBeside } from '#backend/files/move.ts';
import { MADE } from '#backend/files/places.ts';
import { whyShut } from '#backend/files/shut.ts';
import { holdReads, inTurn } from './reads.ts';

/** `home` is that folder. */
export const fileOf = (home: string, name: string): string => join(home, MADE, `${name}.json`);

const ifThere = (error: unknown): undefined => {
  if (whyShut(error) !== undefined) throw error;
};

export const textOf = (home: string, name: string): Promise<string | undefined> =>
  inTurn(fileOf(home, name), (file) => promises.readFile(file, 'utf8')).catch(ifThere);

async function put(draft: string, file: string): Promise<void> {
  const letGo = await holdReads([file]);
  try {
    await moveBeside(draft, file);
  } finally {
    letGo();
  }
}

export const changedAt = async (home: string, name: string): Promise<number> =>
  (await promises.stat(fileOf(home, name)).catch(ifThere))?.mtimeMs ?? 0;

/** The change of each file that somebody here asked for last. */
const last = new Map<string, Promise<unknown>>();

/**
 * Saves what `work` makes of what was there before, while everything else in this program goes on, since the disk can take
 * seconds. Those of one program come one after the other, so the last one stays. While another program is at it, it waits for
 * its turn, but not for one that is stuck.
 */
export function changeText(
  home: string,
  name: string,
  work: (before: Promise<string | undefined>) => Promise<string>,
): Promise<void> {
  const file = fileOf(home, name);
  const save = async () => {
    const now = await work(textOf(home, name));
    const draft = join(folderFor(home), `${name}.json.new`);
    writeFileSync(draft, now, { mode: 0o600 });
    await flush(draft);
    await put(draft, file);
  };
  const until = performance.now() + PATIENCE;
  const mine = (last.get(file) ?? Promise.resolve()).then(() => alone(home, name, { work: save, until }));
  last.set(
    file,
    mine.catch(() => {}),
  );
  return mine;
}
