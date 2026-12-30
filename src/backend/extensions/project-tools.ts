/** The tools that a project brings itself. */
import { join, posix } from 'node:path';
import { z } from 'zod';
import { AtHome } from '#backend/files/at-home.ts';
import { saved } from '#backend/files/json.ts';
import { SKIP } from '#backend/files/look.ts';
import { HOME, MADE, TOOLS } from '#backend/files/places.ts';
import { OWN_FILE } from '#backend/files/run.ts';
import { ofProject } from '#backend/rules/whole-ids.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import type { Toolbox } from './toolbox.ts';

const PREPARED = 'prepared.json';
/** What they were prepared with. It is in the folder that Git leaves out, so every copy of the project prepares its own. */
const prepared = new AtHome(PREPARED, saved(1, z.strictObject({ mark: z.string().nullable() })));

type Says = Pick<Toolbox, 'name' | 'tools' | 'prepare' | 'programs' | 'why' | 'wrong'>;

const placeOf = (word: string) => posix.join(HOME, word);

/**
 * What these tools would start behind a link, which is no file of the project. Whatever prepares them can make links, in the
 * folders that Glopper leaves out.
 */
async function linksIn(root: string, { tools, prepare }: Says): Promise<Toolbox['links']> {
  const runs = [...prepare.map(({ run }) => run), ...tools.flatMap(({ run, validate = [] }) => [run, validate])];
  const words = runs.flat().filter((word) => OWN_FILE.test(word) && !word.split('/').some((name) => SKIP.has(name)));
  const spots = await storageOf(root).spots(words.map(placeOf));
  return new Map(
    words.flatMap((word) => {
      const { isLink = false, other = '' } = spots.get(placeOf(word)) ?? {};
      return isLink ? [[word, other]] : [];
    }),
  );
}

/** Those of the project in this folder. */
export const toolboxIn = async (root: string, says: Says): Promise<Toolbox> => ({
  ...says,
  id: ofProject('tools'),
  folder: join(root, HOME),
  place: TOOLS,
  links: await linksIn(root, says),
  kept: {
    lock: [root, 'prepare-tools'],
    read: () => prepared.read(root)?.mark ?? undefined,
    keep: (mark) => prepared.change(root, () => ({ mark: mark ?? null })),
  },
  again: `delete ${MADE}/${PREPARED} and run it again`,
});
