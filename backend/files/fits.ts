/** Whether this glop may change a project, by the text of its project.json. */
import type { Change } from './change.ts';
import { project } from './formats.ts';
import { PROJECT } from './places.ts';
import { Problems } from './problems.ts';
import { isBehind, OLDEST, whyTooOld } from './version.ts';
import { NotSaved } from './write.ts';

type Says = () => string;

/** Refuses what only a newer one understands. */
export function refuseNewer(says: Says): void {
  const why = whyTooOld(says);
  if (why !== undefined) throw new NotSaved(why);
}

/** Refuses while nobody can say which glop the project needs. */
export function refuseUnknown(says: Says): void {
  const problems = new Problems();
  if (problems.read(project, { text: says }, PROJECT)) return;
  const why = problems.all.find(({ isLost }) => isLost)?.why.replaceAll('\n', ', ');
  throw new NotSaved(`Nothing was saved because of ${PROJECT}: ${why}`);
}

/** Has the project need a glop that understands what this change writes. */
export function needOldest(says: Says, all: Change): void {
  if (isBehind(says) && all.writes.length > 0) all.edit(project, PROJECT, (now) => ({ ...now, glop: OLDEST }));
}
