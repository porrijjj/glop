/** What the page knows of a type of file. */
import type { FileType } from '#backend/files/file-type.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';
import { drawnBy } from './drawn.ts';

type Shown = Given<(typeof project)['gives']>['fileTypes'][number];

/** None draws one that is `wrong`. */
export const fileTypeOf = (type: FileType, wrong: ReadonlySet<string>): Shown => {
  const { id, name, icon } = type;
  return { id, name, icon, ...(!wrong.has(id) && drawnBy(type.draws ?? type)) };
};
