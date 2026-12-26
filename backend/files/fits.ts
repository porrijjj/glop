/** Whether this glop may change a project, by the text of its project.json. */
import type { Change } from './change.ts';
import { project } from './formats.ts';
import { read, Unreadable } from './json.ts';
import { PROJECT } from './places.ts';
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
  try {
    read(project, says(), () => {});
  } catch (error) {
    if (!(error instanceof Unreadable) && !(error instanceof Error && 'code' in error)) throw error;
    const reason = error instanceof Unreadable ? error.message.replaceAll('\n', ', ') : 'it is missing';
    throw new NotSaved(`Nothing was saved because of ${PROJECT}: ${reason}`);
  }
}

/** Has the project need a glop that understands what this change writes. */
export function needOldest(says: Says, all: Change): void {
  if (isBehind(says) && all.writes.length > 0) all.edit(project, PROJECT, (now) => ({ ...now, glop: OLDEST }));
}
