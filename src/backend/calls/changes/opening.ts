/** What opens a project, or begins one. */
import { begin } from '#backend/files/begin.ts';
import { isProject } from '#backend/files/around.ts';
import { settleFirst } from '#backend/files/settled.ts';
import { whyNoProject } from '#backend/files/why-no-project.ts';
import type { Does } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import { lineUp, patiently } from '#backend/calls/patience.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { storageOf } from '#backend/storage/storage-of.ts';

async function opened(here: Here, project: string) {
  const folder = here.chosen(project) ?? here.folder(project);
  await patiently(() => {
    settleFirst(folder); // or half of a new project would count as one
  });
  if (isProject(folder)) return { project: await here.remember(folder) };
  const why = whyNoProject(folder);
  if (why !== undefined) throw new Refused(why);
  return { project: null };
}

/** An agent often can't write anywhere but in the project. That is there all the same, and gets on the list once somebody opens it. */
async function listed(here: Here, project: string): Promise<string> {
  try {
    return await here.remember(here.folder(project));
  } catch {
    return project;
  }
}

type Changes = Does<'change'>;

export const open: Changes['open'] = (here, { project }) => opened(here, project);

export const init: Changes['init'] = async (here, { project, name }) => {
  const chosen = here.chosen(project);
  const folder = chosen ?? here.folder(project);
  await lineUp(folder, (line) => begin({ root: folder, asks: storageOf(folder) }, line, name));
  const id = await (chosen === undefined ? listed(here, project) : here.remember(chosen));
  return here.ask(id, ({ version, setup }) => ({ version, project: id, name: setup.name }));
};
