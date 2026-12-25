/** What does each call, under the same name. */
import type { AnyCall, Given, InProject, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { choices } from './choices.ts';
import type { Answers } from './does.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import type { Here } from './here.ts';
import { project } from './project.ts';
import { show } from './show.ts';
import { watch } from './watch.ts';

type Answer<Of extends AnyCall> = Of['kind'] extends 'watch'
  ? AsyncIterable<Given<Of['gives']>>
  : Promise<Given<Of['gives']>>;

type All = typeof calls;
/** Nothing here changes a project yet. */
type Built = { readonly [Name in keyof All as All[Name]['kind'] extends 'change' ? never : Name]: All[Name] };

/** Answers a question about one project from one version of it. */
const about =
  <Of extends InProject>(answers: Answers<Of>) =>
  (here: Here, takes: Taken<Of>): Promise<Given<Of['gives']>> =>
    here.ask(takes.project, (now) => answers(now, takes));

export const does: { readonly [Name in keyof Built]: (here: Here, takes: Taken<Built[Name]>) => Answer<Built[Name]> } =
  {
    projects: (here) => Promise.resolve({ projects: here.all() }),
    project: about<All['project']>(project),
    find: about<All['find']>(find),
    choices: about<All['choices']>(choices),
    show: about<All['show']>(show),
    file: about<All['file']>(file),
    watch,
  };
