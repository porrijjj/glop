/** Reads a library: a public repo whose `library.json` lists extensions. It never holds their code, only where that is. */
import { z } from 'zod';
import { read, saved, Unreadable } from '#backend/files/json.ts';
import { text, word } from '#backend/files/pieces.ts';
import { nameOf, repo } from '#backend/files/repo.ts';
import type { World } from './source.ts';

const short = text.max(100);
/** Somebody else writes it, maybe for a newer Glopper. So what this one doesn't know is left out instead of refused. */
const format = saved(
  1,
  z.object({
    name: short,
    extensions: z
      .array(z.object({ id: word, name: short, by: short, about: text.max(1000), repo }))
      .max(5000)
      .refine((all) => new Set(all.map(({ id }) => id)).size === all.length, 'lists two extensions with the same id'),
  }),
);
/** `id` is OWNER/NAME of its repo. */
export type Library = Readonly<z.infer<typeof format.says>> & { readonly id: string; readonly address: string };

const FILE = 'library.json';
const LARGEST = 2_000_000;
/** Somebody waits for it, and it is small. */
export const SOON = 15_000;

export async function libraryAt(address: string, get: World['get']): Promise<Library> {
  const content = await get(`${address}/raw/HEAD/${FILE}`, LARGEST, SOON);
  try {
    const said = read(format, content.toString(), (why) => {
      throw new Unreadable(why);
    });
    return { ...said, id: nameOf(address), address };
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    const why = error.message.replaceAll('\n', ', ');
    throw new Unreadable(`Could not read ${FILE} in ${address}: ${why}`, { cause: error });
  }
}
