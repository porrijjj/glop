/** The extensions that a project lists, and those that it is missing. */
import { missingIn } from '#backend/cache/missing.ts';
import type { Here } from './here.ts';

export const extensionsFor = (here: Here, project: string) =>
  here.ask(project, (now) => ({ needed: now.setup.extensions, missing: missingIn(now, here.installed) }));
