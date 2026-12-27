/**
 * What the page can install and update. It only ever names an ID, and never an address or a folder: what it installs is in a
 * library that somebody trusts, and an update is from where they installed it.
 */
import { list } from '#backend/extensions/installed.ts';
import { refuseAnother } from '#backend/extensions/replacing.ts';
import { isFromElsewhere, repoIn } from '#backend/files/repo.ts';
import { isOlder } from '#backend/files/version.ts';
import { fromRepo, shown } from './from-repo.ts';
import type { Here } from './here.ts';
import { listedIn } from './libraries.ts';
import { whyNeeded } from './missing.ts';
import { isNeededFrom, needNew } from './need.ts';
import { Refused } from './refusal.ts';

/** The project says where all who work on it get an extension, and a click in a library doesn't change that. */
async function refuseElsewhere(here: Here, project: string, { id, repo }: { id: string; repo: string }) {
  const known = (await here.ask(project, ({ setup }) => setup.extensions)).find((one) => one.id === id)?.from;
  if (known === undefined || !isFromElsewhere(known, repo)) return;
  throw new Refused(whyNeeded(id, known), undefined, { isFinal: true });
}

/** Installs one that a library lists. The open project needs it from then on. */
export async function installListed(here: Here, asked: { library: string; id: string; project?: string | undefined }) {
  const { library, id, project } = asked;
  const { repo } = await listedIn(here, library, id);
  if (project !== undefined) await refuseElsewhere(here, project, { id, repo });
  const installing = await fromRepo(here, { repo, id, project, isNeeded: true }, (extension, place) => {
    const folder = project === undefined ? undefined : here.folder(project);
    refuseAnother(here.home, { extension, place }, { project: folder });
  });
  if (project !== undefined) await needNew(here, project, installing);
  return shown(installing);
}

/** Every project on this computer has the new version at once, and the open one needs it from then on when it gets this extension from there. */
export async function update(here: Here, { id, project }: { id: string; project?: string | undefined }) {
  const known = list.read(here.home).find((one) => one.id === id);
  if (!known) throw new Refused(`Extension ${id} is not installed`);
  const repo = repoIn(known.from);
  if (repo === undefined)
    throw new Refused(`${id} wasn’t installed from GitHub, so it can’t be updated here.`, undefined, {
      isFinal: true,
    });
  const before = here.installed.extensions.find(({ folder }) => folder === known.folder)?.version;
  const listed = async () =>
    project === undefined
      ? undefined
      : (await here.ask(project, ({ setup }) => setup.extensions)).find((one) => one.id === id);
  const isNeeded = isNeededFrom(repo, await listed());
  const installing = await fromRepo(here, { repo, id, project, isNeeded }, ({ name, version = '' }) => {
    if (before !== undefined && !isOlder(before, version))
      throw new Refused(`${repo} only has ${name} ${version}, and you already have ${before}.`, undefined, {
        isFinal: true,
      });
  });
  if (project !== undefined && (await listed()) !== undefined) await needNew(here, project, installing);
  return shown(installing);
}
