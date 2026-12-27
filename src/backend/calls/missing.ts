/** The extensions that a project lists, and those that it is missing. */
import { missingIn } from '#backend/cache/missing.ts';
import { repoIn } from '#backend/files/repo.ts';
import type { Here } from './here.ts';

export const extensionsFor = (here: Here, project: string) =>
  here.ask(project, (now) => ({ needed: now.setup.extensions, missing: missingIn(now, here.installed) }));

/** Why one with this ID can't be installed from anywhere else, since the project says where all who work on it get it. */
export const whyNeeded = (id: string, from: string) =>
  `This project already has ${id} from a different repo (${repoIn(from) ?? from.replace(/#sha256=.*$/u, '')})`;
