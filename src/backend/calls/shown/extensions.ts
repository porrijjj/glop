/** The extensions of this computer and of a project, as Settings shows them. */
import { list } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { extensionsIn, nameIn } from '#backend/files/in-any.ts';
import { repoIn } from '#backend/files/repo.ts';
import type { Does } from '#backend/calls/does.ts';
import { ownIn } from '#backend/calls/from-repo.ts';
import type { Here } from '#backend/calls/here.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';

type Asks = Does<'ask'>;
type Shown = Awaited<ReturnType<Asks['installed']>>['extensions'][number];

function placeOf(from: string | undefined, folder: string): Pick<Shown, 'repo' | 'from' | 'isLinked'> {
  const repo = repoIn(from);
  if (repo !== undefined) return { repo, isLinked: false };
  return { from: (from ?? folder).replace(/#sha256=.*$/u, ''), isLinked: from === undefined };
}

const saidBy = ({ name, version, about }: InstalledExtension) => ({
  name,
  ...(version !== undefined && { version }),
  ...(about !== undefined && { about }),
});

/** Gives the names of the other projects on this computer that use an extension. */
function usedIn(here: Here, open: string | undefined) {
  const all = here.ids
    .filter((id) => id !== open)
    .map((id) => ({ name: nameIn(here.folder(id)) ?? id, uses: extensionsIn(here.folder(id)) }));
  return (extension: string) => [...new Set(all.flatMap(({ name, uses }) => (uses.includes(extension) ? [name] : [])))];
}

export const installed: Asks['installed'] = async (here, { project }) => {
  const needed = project === undefined ? [] : await here.ask(project, ({ setup }) => setup.extensions);
  const all = here.installed;
  const folder = project === undefined ? undefined : here.folder(project);
  const wrong = wrongAround(here.home, ownIn(here), { installed: all, project: folder });
  const others = usedIn(here, project);
  const known = list.tried(here.home).saved.flatMap((one): Shown[] => {
    const extension = all.extensions.find((other) => other.folder === one.folder);
    if (!extension) return [];
    const { id, why, problems } = extension;
    const its = needed.find((other) => other.id === id);
    const place = { ...saidBy(extension), ...placeOf(one.from, one.folder) };
    const own = [...(why === undefined ? [] : [why]), ...problems, ...wrong(id), ...(its?.problems ?? [])];
    return [{ id, ...place, isHere: true, isUsed: its !== undefined, others: others(id), problems: [...new Set(own)] }];
  });
  const lost = needed
    .filter(({ id }) => !here.installed.extensions.some((one) => one.id === id))
    .map(({ id, name, problems }) => ({
      id,
      name,
      isLinked: false,
      isHere: false,
      isUsed: true,
      others: [],
      problems: [...problems],
    }));
  return { extensions: [...known, ...lost] };
};
