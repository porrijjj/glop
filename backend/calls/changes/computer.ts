/** What changes something on this computer before there is anything in a project. */
import { begin } from '#backend/files/begin.ts';
import type { Does } from '#backend/calls/does.ts';
import { you } from './you.ts';

export const ofComputer: Pick<Does<'change'>, 'init' | 'you'> = {
  init: (here, { project, name }) => {
    begin(here.folder(project), name);
    return here.ask(project, ({ version, setup }) => ({ version, name: setup.name }));
  },
  you: (here, takes) => Promise.try(you, here, takes),
};
