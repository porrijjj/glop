/** Reads files of this computer by their full path, however large they are. */
import { createHash } from 'node:crypto';
import { closeSync, openSync, promises, readSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fewAtATime } from './few.ts';
import type { Mark } from './look.ts';
import type { Reads } from './prints.ts';
import { codeOf, type NotRead, whyShut } from './shut.ts';

/** Most files are smaller than the first piece of one. */
const FIRST = 1 << 16;
const PIECE = 1 << 20;

/**
 * Two pieces take turns, so that a video never needs more memory than any other file. The next one is read while `onPiece` is
 * at the last one, which takes about as long.
 */
export async function readAll(file: string, onPiece: (piece: Buffer) => void): Promise<NotRead | undefined> {
  let open: promises.FileHandle | undefined;
  try {
    open = await promises.open(file);
    let [now, next] = [Buffer.allocUnsafe(FIRST), Buffer.allocUnsafe(FIRST)];
    let reading = open.read(now);
    while (true) {
      const { bytesRead } = await reading;
      if (bytesRead === 0) return undefined;
      if (bytesRead >= FIRST && next.length < PIECE) next = Buffer.allocUnsafe(PIECE); // most files end before that
      reading = open.read(next);
      onPiece(now.subarray(0, bytesRead));
      [now, next] = [next, now];
    }
  } catch (error) {
    return { code: codeOf(error) };
  } finally {
    await open?.close();
  }
}

/** For whoever has nothing but the full path of a file, which isn't in the project. */
export const ON_COMPUTER: Reads = {
  listed: async (files) => {
    const marks = new Map<string, Mark | NotRead>();
    await fewAtATime(files, async (file) => {
      try {
        const { size, mtimeMs: changed } = await promises.stat(file);
        marks.set(file, { size, changed });
      } catch (error) {
        const code = whyShut(error);
        if (code !== undefined) marks.set(file, { code });
      }
    });
    return marks;
  },
  read: readAll,
};

/** Every file in each of these folders, by its path from there. It goes behind no link. */
export async function belowOnComputer(
  folders: readonly string[],
): Promise<ReadonlyMap<string, readonly string[] | NotRead>> {
  const below = new Map<string, readonly string[] | NotRead>();
  for (const folder of folders)
    try {
      const rows = await promises.readdir(folder, { withFileTypes: true, recursive: true });
      const files = rows.filter((row) => row.isFile()).map((row) => relative(folder, join(row.parentPath, row.name)));
      below.set(
        folder,
        files.map((file) => file.replaceAll('\\', '/')),
      );
    } catch (error) {
      below.set(folder, { code: codeOf(error) });
    }
  return below;
}

/** What is in a file, while everybody else waits. It is read piece by piece too. */
export function fingerprint(file: string): string {
  const hash = createHash('sha256');
  const piece = Buffer.alloc(PIECE);
  const open = openSync(file, 'r');
  try {
    for (let read = readSync(open, piece); read > 0; read = readSync(open, piece)) hash.update(piece.subarray(0, read));
  } finally {
    closeSync(open);
  }
  return hash.digest('hex');
}
