/** What answers each question about a project, from one version of it. */
import type { Given, InProject, Taken } from '#calls/call.ts';
import { choices } from './choices.ts';
import type { All, Answers, Does } from './does.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import type { Here } from './here.ts';
import { faces, people, projects } from './people.ts';
import { projectFor } from './project.ts';
import { show } from './show.ts';
import { tools, validation } from './tools.ts';

const about =
  <Of extends InProject>(answers: Answers<Of>) =>
  (here: Here, takes: Taken<Of>): Promise<Given<Of['gives']>> =>
    here.ask(takes.project, (now) => answers(now, takes));

export const asks: Does<'ask'> = {
  projects,
  people,
  faces,
  project: (here, takes) => here.ask(takes.project, (now) => projectFor(here.home)(now, takes)),
  find: about<All['find']>(find),
  choices: about<All['choices']>(choices),
  tools: about<All['tools']>(tools),
  validation: about<All['validation']>(validation),
  show: about<All['show']>(show),
  file: about<All['file']>(file),
};
