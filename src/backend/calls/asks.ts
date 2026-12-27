/** What answers each question about a project, from one version of it. */
import { about } from './about.ts';
import { choices } from './choices.ts';
import type { All, Does } from './does.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import { projectFor } from './project.ts';
import { ofComputer } from './settings.ts';
import { show } from './show.ts';
import { tools, validation } from './tools.ts';

export const asks: Does<'ask'> = {
  ...ofComputer,
  project: (here, takes) => about<All['project']>(projectFor(here.home))(here, takes),
  find: about<All['find']>(find),
  choices: about<All['choices']>(choices),
  tools: about<All['tools']>(tools),
  validation: about<All['validation']>(validation),
  show: about<All['show']>(show),
  file: about<All['file']>(file),
};
