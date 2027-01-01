/** The extensions of this computer and of a project, as Settings shows them. */
import { NO_ADDRESS } from '#backend/cache/wanted.ts';
import { list } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { repoIn } from '#backend/files/repo.ts';
import { aboutOf } from '#backend/storage/single.ts';
import type { Does } from '#backend/calls/does.ts';
import { chosenHere, ownIn } from '#backend/calls/with-needed.ts';
import type { Here } from '#backend/calls/here.ts';
import { extensionsFor, whyNeeded, whyTaken } from '#backend/calls/missing.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';

type Asks = Does<'ask'>;
type Shown = Awaited<ReturnType<Asks['installed']>>['extensions'][number];

function placeOf(from: string | undefined, folder: string): Pick<Shown, 'repo' | 'from' | 'isLinked' | 'isBuiltIn'> {
  const repo = repoIn(from);
  if (repo !== undefined) return { repo, isLinked: false };
  return { from: (from ?? folder).replace(/#sha256=.*$/u, ''), isLinked: from === undefined };
}

/** Each once, also when one of them goes on where another ends. */
const eachOnce = (all: readonly string[]) => [
  ...new Set(all.filter((one) => !all.some((other) => other !== one && other.startsWith(one)))),
];

const saidBy = ({ name, version, about }: InstalledExtension) => ({
  name,
  ...(version !== undefined && { version }),
  ...(about !== undefined && { about }),
});

/** Gives the names of the other projects on this computer that use an extension. */
async function usedIn(here: Here, open: string | undefined) {
  const others = here.ids.filter((id) => id !== open);
  const all = await Promise.all(
    others.map(async (id) => {
      const { name = id, extensions } = await aboutOf(here.folder(id));
      return { name, uses: extensions };
    }),
  );
  return (extension: string) => [...new Set(all.flatMap(({ name, uses }) => (uses.includes(extension) ? [name] : [])))];
}

const NO_PROJECT: Awaited<ReturnType<typeof extensionsFor>> = { needed: [], missing: [], usedBy: () => {} };

export const installed: Asks['installed'] = async (here, { project }) => {
  const all = here.installed;
  const { needed, missing, usedBy } = project === undefined ? NO_PROJECT : await extensionsFor(here, project);
  const folder = project === undefined ? undefined : here.folder(project);
  const wrong = await wrongAround(here.home, ownIn(here), { installed: all, project: folder });
  const others = await usedIn(here, project);
  const inProject = (id: string) => {
    const its = needed.find((one) => one.id === id);
    const names = usedBy(id);
    return {
      isUsed: its !== undefined,
      isOther: its?.isOther === true,
      isMissing: missing.some((one) => one.id === id),
      ...(names !== undefined && { usedBy: names }),
    };
  };
  const places = [
    ...chosenHere(here).map((one) => ({ at: one.folder, place: { isLinked: false, isBuiltIn: true as const } })),
    ...list.tried(here.home).saved.map((one) => ({ at: one.folder, place: placeOf(one.from, one.folder) })),
  ];
  const known = places.flatMap((one): Shown[] => {
    const extension = all.extensions.find((other) => other.folder === one.at);
    if (!extension) return [];
    const { id, why, problems } = extension;
    const its = needed.find((other) => other.id === id);
    const place = { ...saidBy(extension), ...one.place };
    const standing = inProject(id);
    const taken = 'repo' in place && {
      taken: whyTaken(extension.name, place.repo, standing.isUsed && !standing.isOther),
    };
    const own = [...(why === undefined ? [] : [why]), ...problems, ...wrong(id), ...(its?.problems ?? [])];
    const can = { isUsable: why === undefined, ...taken };
    return [{ id, ...place, isHere: true, ...can, ...standing, others: others(id), problems: eachOnce(own) }];
  });
  const lost = [...new Set([...needed, ...missing].map(({ id }) => id))]
    .filter((id) => !all.extensions.some((one) => one.id === id))
    .map((id): Shown => {
      const its = needed.find((one) => one.id === id);
      const standing = inProject(id);
      const why = its?.from === undefined ? [NO_ADDRESS] : [];
      const problems = standing.isMissing ? why : (its?.problems ?? []); // or nobody can tell what is here
      const place = its?.from === undefined ? { isLinked: false } : placeOf(its.from, '');
      const taken = its?.from === undefined ? {} : { taken: whyNeeded(id, its.from) };
      const own = { id, name: id, isHere: false, isUsable: false, others: [], problems };
      return Object.assign(place, taken, standing, own);
    });
  return { extensions: [...known, ...lost] };
};
