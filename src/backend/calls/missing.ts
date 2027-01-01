/** The extensions that a project lists, those that it is missing, and what in it uses each, as Settings shows them. */
import { namingIn } from '#backend/cache/missing.ts';
import { repoIn } from '#backend/files/repo.ts';
import { inSettings } from '#backend/rules/sentence.ts';
import { wayOut } from '#backend/rules/way-out.ts';
import type { Here } from './here.ts';

export const extensionsFor = (here: Here, project: string) =>
  here.ask(project, (now) => ({
    needed: now.setup.extensions.map((one) => ({ ...one, problems: one.problems.map(inSettings) })),
    ...namingIn(now, here.installed),
  }));

/** Why one with this ID can't be installed from anywhere else, since the project says where all who work on it get it. */
export const whyNeeded = (id: string, from: string) =>
  `This project already has ${id} from a different repo (${repoIn(from) ?? from.replace(/#sha256=.*$/u, '')})`;

/** Why a library can't install one that is here from another repo. */
export const whyTaken = (name: string, repo: string, isUsed: boolean) =>
  `${name} is already installed from ${repo.replace('https://', '')}. ${wayOut.uninstall(isUsed)}`;
