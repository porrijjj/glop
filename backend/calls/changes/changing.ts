import type { Changes } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import type { Given, InProject, Taken } from '#calls/call.ts';

/** Makes a change in its project while nobody else can. */
export const changing =
  <Of extends InProject>(changes: Changes<Of>) =>
  (here: Here, takes: Taken<Of>): Promise<Given<Of['gives']>> =>
    here.change(takes.project, (now, all) => changes(now, takes, all));
