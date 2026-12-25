/** What answers each question about a project, from one version of it. */
import type { Given, InProject, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { choices } from './choices.ts';
import type { Answers, Does } from './does.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import type { Here } from './here.ts';
import { projectFor } from './project.ts';
import { show } from './show.ts';
import { tools, validation } from './tools.ts';

type All = typeof calls;

const about =
  <Of extends InProject>(answers: Answers<Of>) =>
  (here: Here, takes: Taken<Of>): Promise<Given<Of['gives']>> =>
    here.ask(takes.project, (now) => answers(now, takes));

export const asks: Does<'ask'> = {
  projects: (here) => Promise.resolve({ projects: here.all() }),
  project: (here, takes) => here.ask(takes.project, (now) => projectFor(here.home)(now, takes)),
  find: about<All['find']>(find),
  choices: about<All['choices']>(choices),
  tools: about<All['tools']>(tools),
  validation: about<All['validation']>(validation),
  show: about<All['show']>(show),
  file: about<All['file']>(file),
};
