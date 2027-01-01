/** What came in for somebody who waits, where `glopper show` has no words for exactly that. */
import type { Given } from '#calls/call.ts';
import type { event } from '#calls/shapes/activity.ts';
import type { Names, Around } from './around.ts';
import { eventLines } from './event.ts';
import { hiddenLines } from './hidden.ts';
import type { Shown } from './review.ts';
import { rowLine } from './row.ts';
import { dayOf, inside, Words } from './words.ts';

interface Noted extends Pick<Shown, 'row'> {
  readonly note: Given<typeof event>;
  readonly names: Names;
}

/** The note of a new status: the work, and then the same as its activity says. */
export function notedText({ note, row, names }: Noted, { project }: Around): string[] {
  const words = new Words(project, names);
  const lines = eventLines(note, words, true).flatMap((line) => inside(line));
  return [rowLine(row, words), [dayOf(note.at), ...lines].join('\n')];
}

/** What a reviewer reads before looking at the files: only that there is something, and how to read it then. */
export const hiddenText = (shown: Shown, { project }: Around): string[] => [
  rowLine(shown.row, new Words(project, shown.names)),
  ...hiddenLines(shown),
];
