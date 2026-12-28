/**
 * The files that somebody adds to what they write, until it is sent. The page has no path of them, so each is copied into
 * the own folder of whoever uses this computer. From there the comment gets its copy.
 */
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { promises, type Readable, Transform } from 'node:stream';
import { folderFor } from './lock.ts';
import { path } from './pieces.ts';
import { MADE, MARKER } from './places.ts';
import { NotSaved } from './write.ts';

const UNSENT = 'unsent';
/** One can be in a draft that its page couldn't save yet. */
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

export interface Coming {
  readonly name: string;
  readonly content: Readable;
  /** How many bytes it can have. */
  readonly most: number;
}

/** Keeps one under an ID that none has. Gives whether all of it is there now. */
export async function keepUnsent(home: string, id: string, { name, content, most }: Coming): Promise<boolean> {
  const folder = join(folderFor(home), UNSENT, id);
  if (existsSync(folder)) return false;
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  try {
    await promises.pipeline(content, atMost(most), createWriteStream(join(folder, usable(name)), { flags: 'wx' }));
    return true;
  } catch (error) {
    rmSync(folder, { recursive: true, force: true });
    if (error instanceof NotSaved) return false;
    throw error;
  }
}

/** The full path of one. None when it is no longer there. */
export function unsentAt(home: string, id: string): string | undefined {
  const folder = join(home, MADE, UNSENT, id);
  const [name] = existsSync(folder) ? readdirSync(folder) : [];
  return name === undefined ? undefined : join(folder, name).replaceAll('\\', '/');
}

/** The full paths of all these, for the comment that gets them. */
export const allUnsent = (home: string, ids: readonly string[]): string[] =>
  ids.map((id) => {
    const place = unsentAt(home, id);
    if (place === undefined)
      throw new NotSaved('An attached file is no longer available. Remove it and attach it again');
    return place;
  });

function forgetOne(folder: string, isSent: boolean): void {
  try {
    const { mtimeMs = Infinity } = statSync(folder, { throwIfNoEntry: false }) ?? {};
    if (isSent || Date.now() - mtimeMs > LONGEST) rmSync(folder, { recursive: true, force: true });
  } catch {
    // Another program has it open. It goes another time
  }
}

/** Forgets those that nobody is about to send. `used` are the IDs of those in a draft, and `sent` of those just sent. */
export function forgetUnsent(home: string, used: ReadonlySet<string>, sent: readonly string[] = []): void {
  const all = join(home, MADE, UNSENT);
  if (!existsSync(all)) return;
  for (const id of readdirSync(all)) if (!used.has(id)) forgetOne(join(all, id), sent.includes(id));
}
