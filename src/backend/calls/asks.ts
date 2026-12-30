/** What answers each question about a project, from one version of it. */
import { about } from './about.ts';
import { choices } from './choices.ts';
import type { Does } from './does.ts';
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

/** The same for what somebody has on the screen, whose files are looked at before all others. */
const showing =
  <Takes extends { readonly project: string }, Of>(
    answers: (here: Here, takes: Takes) => Promise<Of>,
    recordsIn: (takes: Takes, answer: Of) => readonly string[],
  ) =>
  async (here: Here, takes: Takes): Promise<Of> => {
    const answer = await answers(here, takes);
    here.first(takes.project, recordsIn(takes, answer));
    return answer;
  };
const opened = ({ name }: Opens): string[] => (name === undefined ? [] : [name]);

export const asks: Does<'ask'> = {
  ...ofComputer,
  project: (here, takes) => about(projectFor(here.home))(here, takes),
  find: showing(about(find), (_, { lines }) => lines.flatMap((line) => ('row' in line ? [line.row.id] : []))),
  choices: about(choices),
  tools: about(tools),
  validation: about(validation),
  show: showing(about(show), opened),
  file: showing(about(file), opened),
};
