/** Opens files of this computer, so that somebody can have parts of them. */
import { promises } from 'node:fs';
import type { OpenFile } from '#backend/storage/storage.ts';
import { markOf } from './walk.ts';

/** `at` is its full path. Fails when nobody can open it. */
export async function openAt(at: string): Promise<OpenFile> {
  const file = await promises.open(at);
  try {
    return {
      mark: markOf(await file.stat()),
      part: (start, end) => file.createReadStream({ start, end, autoClose: false }),
      close: () => file.close(),
    };
  } catch (error) {
    await file.close();
    throw error;
  }
}
