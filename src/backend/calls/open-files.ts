/** Opens the files that records list, wherever they are. */
import { withBrought } from '#backend/storage/brought.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import type { OpenFile } from '#backend/storage/storage.ts';
import type { Here } from './here.ts';
import { served, type Wanted } from './served.ts';

export type { OpenFile } from '#backend/storage/storage.ts';

const filesOf = (here: Here, { project }: Wanted) =>
  withBrought(storageOf(here.folder(project)), here.installed.extensions);

/** None when nobody can open it. Whoever gets it has to close it. */
export async function openIn(here: Here, wanted: Wanted): Promise<OpenFile | undefined> {
  const file = await filesOf(here, wanted).open(wanted.place);
  return 'code' in file ? undefined : file;
}

/** The full path on this computer of a file that a record lists, as it is now. None when nobody can open it. */
export async function realOf(here: Here, wanted: Wanted): Promise<string | undefined> {
  const { place } = wanted;
  const files = filesOf(here, wanted);
  const now = (await files.listed([place])).get(place);
  const mark = now && !('code' in now) ? now : undefined;
  const known = await served(here, wanted, ({ bytes, changed }) => bytes === mark?.size && changed === mark.changed);
  if (!known) return undefined;
  const real = (await files.real([place])).get(place);
  return typeof real === 'string' ? real : undefined;
}
