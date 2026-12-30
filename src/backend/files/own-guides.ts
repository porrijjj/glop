/** The guides of a project, without looking at anything else in it. */
import { join } from 'node:path';
import { hasFile } from './file-at.ts';
import * as formats from './formats.ts';
import { PROJECT_GUIDES } from './guide.ts';
import { textsIn } from '#backend/storage/disk/at-once.ts';
import { GUIDES, HOME } from './places.ts';
import { Problems } from './problems.ts';

/** The guides that a project brings, or why nobody can read which there are. The same as those of an extension. */
export function guidesIn(root: string) {
  const problems = new Problems();
  const isThere = hasFile(root, GUIDES);
  const all = isThere ? problems.read(formats.guides, textsIn(root), GUIDES) : undefined;
  const [lost] = problems.lost;
  return {
    id: PROJECT_GUIDES,
    folder: join(root, HOME),
    guides: all?.guides ?? [],
    why: lost && `${lost.place}: ${lost.why}`,
  };
}
