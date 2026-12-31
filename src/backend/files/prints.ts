/** What a fingerprint of a file is, and how one is made of what whoever keeps the file reads. */
import { createHash } from 'node:crypto';
import { isAbsolute } from 'node:path';
import type { Mark } from './look.ts';
import { notDownloaded, pointerIn } from './pointer.ts';
import { isGone, type NotRead } from './shut.ts';
import { placeOf } from './why-not.ts';
import { NotSaved, refusedAt } from './write.ts';

/** What reads files that can be anything and of any size. */
export interface Reads {
  /**
   * The marks of files that records list, which can be any in the project. What is gone, isn't a file or lies outside of the
   * project has none.
   */
  readonly listed: (places: readonly string[]) => Promise<ReadonlyMap<string, Mark | NotRead>>;
  /**
   * Reads one that `listed` has a mark of, however large it is. The first piece has at least 8000 bytes, or all there are, and
   * each is only there until `onPiece` is done with it. A large file comes in many, so that somebody can say how far it is. Says why when nobody can read all of it.
   */
  readonly read: (place: string, onPiece: (piece: Buffer) => void) => Promise<NotRead | undefined>;
}

export interface Print {
  readonly sha256: string;
  /** The fingerprint of the file itself, while there is only what Git LFS puts in its place until it has downloaded it. */
  readonly pointsTo?: string | undefined;
}

export async function printOf({ read }: Pick<Reads, 'read'>, file: string): Promise<Print | NotRead> {
  const hash = createHash('sha256');
  let pointsTo: string | undefined;
  let isFirst = true;
  const why = await read(file, (piece) => {
    if (isFirst) pointsTo = pointerIn(piece)?.sha256;
    isFirst = false;
    hash.update(piece);
  });
  return why ?? { sha256: hash.digest('hex'), pointsTo };
}

/**
 * The fingerprint alone. Refuses a file that nobody can read, and one that isn't downloaded, since nobody can attach or copy
 * what isn't here.
 */
export function sha256Of(root: string, file: string, print: Print | NotRead): string {
  const place = isAbsolute(file) ? placeOf(root, file) : file;
  if ('code' in print) throw refusedAt(place, print);
  if (print.pointsTo !== undefined) throw new NotSaved(notDownloaded(place));
  return print.sha256;
}

/** The same for something that may be no file, such as a folder or a link that leads out of the project. That has none. */
export const sha256If = (root: string, file: string, print: Print | NotRead): string | undefined =>
  'code' in print && isGone(print) ? undefined : sha256Of(root, file, print);
