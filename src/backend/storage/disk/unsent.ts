/** The files that somebody adds to what they write, in the own folder of whoever uses this computer until it is sent. */
import { createWriteStream, existsSync, mkdirSync, promises, rmSync } from 'node:fs';
import { join } from 'node:path';
import { promises as streams, Transform } from 'node:stream';
import type { Coming } from '#backend/files/keeps.ts';
import { folderFor } from '#backend/files/lock.ts';
import { path } from '#backend/files/pieces.ts';
import { MADE, MARKER } from '#backend/files/places.ts';
import { whyShut } from '#backend/files/shut.ts';
import { NotSaved } from '#backend/files/write.ts';

const UNSENT = 'unsent';
/** One can be in a draft that its page couldn't save yet, or that another window has sent. */
const LONGEST = 86_400_000;

/**
 * A name that every system can have, and that nothing here or in Git takes for a file of its own, such as `.gitattributes`.
 * The browser says it, and that can be anything.
 */
function usable(name: string): string {
  const plain = name
    .normalize()
    .replaceAll(/[\\/:*?"<>|\p{Cc}\p{Cs}]/gu, '-')
    .replaceAll(/^[ .]+|[ .]+$/gu, '');
  const isOurs = plain.toLowerCase() === MARKER;
  return !isOurs && path.safeParse(plain).success ? plain : `file-${plain}`.replace(/-$/u, '');
}

const atMost = (most: number) => {
  let size = 0;
  return new Transform({
    transform(piece: Buffer, _, next) {
      size += piece.length;
      if (size > most) next(new NotSaved('The file is too large'));
      else next(null, piece);
    },
  });
};

export async function keepUnsent(home: string, id: string, { name, content, most }: Coming): Promise<boolean> {
  const folder = join(folderFor(home), UNSENT, id);
  if (existsSync(folder)) return false;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  try {
    await streams.pipeline(content, atMost(most), createWriteStream(join(folder, usable(name)), { flags: 'wx' }));
    return true;
  } catch (error) {
    rmSync(folder, { recursive: true, force: true });
    if (error instanceof NotSaved) return false;
    throw error;
  }
}

/** What is in a folder. Nothing when it isn't there. */
const namesIn = (folder: string): Promise<string[]> =>
  promises.readdir(folder).catch((error: unknown) => {
    if (whyShut(error) !== undefined) throw error;
    return [];
  });

/** The full path of one. None when it is no longer there. */
export async function unsentAt(home: string, id: string): Promise<string | undefined> {
  const folder = join(home, MADE, UNSENT, id);
  const [name] = await namesIn(folder);
  return name === undefined ? undefined : join(folder, name).replaceAll('\\', '/');
}

/** The date of its folder says since when it is in no draft. */
async function forgetOne(folder: string, hasLeft: boolean): Promise<void> {
  const now = new Date();
  try {
    if (hasLeft) await promises.utimes(folder, now, now);
    else if (now.getTime() - (await promises.stat(folder)).mtimeMs > LONGEST)
      await promises.rm(folder, { recursive: true, force: true });
  } catch {
    // Another program has it open, or has just deleted it. In the first case it goes another time
  }
}

export async function forgetUnsent(home: string, used: ReadonlySet<string>, left: ReadonlySet<string>): Promise<void> {
  const all = join(home, MADE, UNSENT);
  for (const id of await namesIn(all)) if (!used.has(id)) await forgetOne(join(all, id), left.has(id));
}
