/** Looks at the files that records list, and reads them. Anybody can put a link in place of one, or of a folder that it is in. */
import { promises } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import { isInside } from '#backend/files/inside.ts';
import { isOurs, type Mark } from '#backend/files/look.ts';
import { codeOf, whyShut } from '#backend/files/shut.ts';
import type { NotRead, Storage } from '#backend/storage/storage.ts';
import { openAt } from './opened.ts';
import { markOf } from './walk.ts';

/** Most files are smaller than the first piece of one. */
const FIRST = 1 << 16;
const PIECE = 1 << 20;

/** What another name for something has in it on Windows, so only the system knows what it is. */
const OTHER_NAME = /[~:]/u;

/** Says whether what is in a folder is in the project. It takes long to ask where a folder really is, so that is only done after a link. */
function insideOf(root: string) {
  const known = new Map<string, Promise<boolean>>([['.', Promise.resolve(true)]]);
  const look = async (folder: string): Promise<boolean> => {
    const isAsNamed = (await isPlain(posix.dirname(folder))) && !OTHER_NAME.test(posix.basename(folder));
    return isAsNamed && !(await promises.lstat(join(root, folder))).isSymbolicLink();
  };
  /** Whether it is where its name says, without a link on the way there. */
  const isPlain = (folder: string): Promise<boolean> => {
    const isIt = known.get(folder) ?? look(folder);
    known.set(folder, isIt);
    return isIt;
  };
  return async (folder: string): Promise<boolean> => (await isPlain(folder)) || isInside(root, folder);
}

export async function listedAt(root: string, places: readonly string[]): Promise<ReadonlyMap<string, Mark | NotRead>> {
  const isIn = insideOf(root);
  const files = new Map<string, Mark | NotRead>();
  await fewAtATime(places, async (place) => {
    const at = join(root, place);
    try {
      const row = await promises.lstat(at);
      const isSure = !row.isSymbolicLink() && !OTHER_NAME.test(posix.basename(place));
      const file = isSure ? row : await promises.stat(at);
      if (file.isFile() && (isSure ? await isIn(posix.dirname(place)) : isInside(root, place)))
        files.set(place, markOf(file));
    } catch (error) {
      const code = whyShut(error);
      if (code !== undefined) files.set(place, { code });
    }
  });
  return files;
}

/** Every file of a project on this computer is a real one. */
export async function realAt(root: string, places: readonly string[]): ReturnType<Storage['real']> {
  const files = await listedAt(root, places);
  return new Map([...files].map(([place, file]) => [place, 'code' in file ? file : join(root, place)]));
}

/** One piece takes the place of the one before, so that a video never needs more memory than any other file. */
export async function readAt(
  root: string,
  place: string,
  onPiece: (piece: Buffer) => void,
): Promise<NotRead | undefined> {
  let file: promises.FileHandle | undefined;
  try {
    file = await promises.open(join(root, place));
    for (let piece = Buffer.allocUnsafe(FIRST); ;) {
      const { bytesRead } = await file.read(piece, 0, piece.length);
      if (bytesRead === 0) return undefined;
      onPiece(piece.subarray(0, bytesRead));
      if (bytesRead === FIRST) piece = Buffer.allocUnsafe(PIECE); // most files end before that
    }
  } catch (error) {
    return { code: codeOf(error) };
  } finally {
    await file?.close();
  }
}

export const openedAt = (root: string, place: string): ReturnType<Storage['open']> =>
  openAt(join(root, place)).catch((error: unknown) => ({ code: codeOf(error) }));

/** It goes behind no link, so all of it is in the project. */
export const withinAt = async (root: string, folders: readonly string[]): ReturnType<Storage['within']> => {
  const places = new Set<string>();
  await fewAtATime(folders, async (folder) => {
    const rows = await promises.readdir(join(root, folder), { withFileTypes: true, recursive: true }).catch(() => []);
    for (const row of rows) {
      const place = relative(root, join(row.parentPath, row.name)).replaceAll('\\', '/');
      if (row.isFile() && !isOurs(place)) places.add(place);
    }
  });
  const marks = new Map<string, Mark>();
  await fewAtATime([...places], async (place) => {
    const file = await promises.stat(join(root, place)).catch(() => null);
    if (file) marks.set(place, markOf(file));
  });
  return marks;
};
