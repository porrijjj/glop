/**
 * The folders outside of a project that it has files in, as they are on this computer. A project only says what it calls each.
 * Glopper reads nothing in one that isn't on this list, so nobody else can have it look around here, whatever they write.
 */
import { ListAtHome } from './list-at-home.ts';
import { known, type KnownOutside, type OutsideFolder, reallyAt } from './outside-known.ts';

const folders = new ListAtHome('folders', 'folders', 1, known);

/** While nobody can read the list, this computer has none of them. */
export const outsideOn = (home: string): readonly KnownOutside[] => folders.tried(home).saved;

/** The full paths of those of a project, given where that really is. Nobody waits for it. */
export const outsideAside = async (home: string, project: string): Promise<readonly string[]> =>
  (await folders.readAside(home)).filter((one) => one.project === project).map(({ folder }) => folder);

/** From now on, the project in this folder finds these here. */
export async function rememberOutside(home: string, root: string, more: readonly OutsideFolder[]): Promise<void> {
  const project = reallyAt(root);
  const isOther = (one: KnownOutside) => one.project !== project || more.every(({ name }) => name !== one.name);
  await folders.change(home, (all) => [
    ...all.filter(isOther),
    ...more.map(({ name, folder }) => ({ project, name, folder })),
  ]);
}
