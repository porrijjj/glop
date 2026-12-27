/** The extensions of this computer and of a project, as Settings shows them. */
import { list } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { repoIn } from '#backend/files/repo.ts';
import type { Does } from '#backend/calls/does.ts';
import { ownIn } from '#backend/calls/from-repo.ts';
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

export const installed: Asks['installed'] = async (here, { project }) => {
  const needed = project === undefined ? [] : await here.ask(project, ({ setup }) => setup.extensions);
  const all = here.installed;
  const folder = project === undefined ? undefined : here.folder(project);
  const wrong = wrongAround(here.home, ownIn(here), { installed: all, project: folder });
  const known = list.tried(here.home).saved.flatMap((one): Shown[] => {
    const extension = all.extensions.find((other) => other.folder === one.folder);
    if (!extension) return [];
    const { id, why, problems } = extension;
    const its = needed.find((other) => other.id === id);
    const place = { ...saidBy(extension), ...placeOf(one.from, one.folder) };
    const own = [...(why === undefined ? [] : [why]), ...problems, ...wrong(id), ...(its?.problems ?? [])];
    return [{ id, ...place, isHere: true, isUsed: its !== undefined, problems: [...new Set(own)] }];
  });
  const lost = needed
    .filter(({ id }) => !here.installed.extensions.some((one) => one.id === id))
    .map(({ id, name, problems }) => ({
      id,
      name,
      isLinked: false,
      isHere: false,
      isUsed: true,
      problems: [...problems],
    }));
  return { extensions: [...known, ...lost] };
};
