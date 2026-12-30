/** What answers each question about a project, from one version of it. */
import { about } from './about.ts';
import { choices } from './choices.ts';
import type { All, Does } from './does.ts';
import type { Here } from './here.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import { projectFor } from './project.ts';
import { ofComputer } from './settings.ts';
import { show } from './show.ts';
import { tools, validation } from './tools.ts';

interface Opens {
  readonly project: string;
  readonly name?: string | undefined;
}

/** The same for what somebody opens, whose files are looked at before all others. */
const opening =
  <Takes extends Opens, Of>(answers: (here: Here, takes: Takes) => Promise<Of>) =>
  async (here: Here, takes: Takes): Promise<Of> => {
    const answer = await answers(here, takes);
    if (takes.name !== undefined) here.first(takes.project, takes.name);
    return answer;
  };

export const asks: Does<'ask'> = {
  ...ofComputer,
  project: (here, takes) => about<All['project']>(projectFor(here.home))(here, takes),
  find: about<All['find']>(find),
  choices: about<All['choices']>(choices),
  tools: about<All['tools']>(tools),
  validation: about<All['validation']>(validation),
  show: opening(about<All['show']>(show)),
  file: opening(about<All['file']>(file)),
};
