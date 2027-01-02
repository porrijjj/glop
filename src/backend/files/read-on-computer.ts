/** Reads files of this computer by their full path, however large they are. */
import { createHash } from 'node:crypto';
import { closeSync, openSync, promises, readSync } from 'node:fs';
import { join } from 'node:path';
import { type Below, belowHere } from './below.ts';
import { fewAtATime } from './few.ts';
import type { Mark } from './look.ts';
import type { Reads } from './prints.ts';
import { codeOf, type NotRead, whyShut } from './shut.ts';

export type { Below } from './below.ts';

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

async function filesBelow(folder: string): Promise<readonly string[]> {
  const files: string[] = [];
  for (let left = ['']; left.length > 0;) {
    const next: string[] = [];
    await fewAtATime(left, async (inside) => {
      const here = belowHere(inside, await promises.readdir(join(folder, inside), { withFileTypes: true }));
      files.push(...here.files);
      next.push(...here.folders);
    });
    left = next;
  }
  return files;
}

/** What belongs to each of these folders. */
export async function belowOnComputer(folders: readonly string[]): Promise<ReadonlyMap<string, Below>> {
  const below = new Map<string, Below>();
  for (const folder of folders)
    try {
      below.set(folder, await filesBelow(folder));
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
