/** The guides of a project, without looking at anything else in it. */
import { join } from 'node:path';
import * as formats from './formats.ts';
import { PROJECT_GUIDES } from './guide.ts';
import type { Files } from './look.ts';
import { GUIDES, HOME } from './places.ts';
import { Problems } from './problems.ts';

/** The guides that a project brings, or why nobody can read which there are. The same as those of an extension. None of `files` is for one without the file. */
export function guidesIn(root: string, files: Pick<Files, 'text'> | undefined) {
  const problems = new Problems();
  const all = files && problems.read(formats.guides, files, GUIDES);
  const [lost] = problems.lost;
  return {
    id: PROJECT_GUIDES,
    folder: join(root, HOME),
    guides: all?.guides ?? [],
    why: lost && `${lost.place}: ${lost.why}`,
  };
}
