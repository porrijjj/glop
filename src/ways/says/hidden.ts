/** What a reviewer doesn't get before looking. */
import { commandFor, shortOf } from './cut.ts';
import type { Shown } from './review.ts';
import { count } from './words.ts';

/** What was left out, and what to type to read it after looking. */
export function hiddenLines({ row, workflow, step, revision, hidden }: Shown): string[] {
  if (!hidden) return [];
  const one = workflow?.steps.find(({ id }) => id === step);
  const { note, results, comments } = hidden;
  // One revision comes without comments, and only that of the current files has the note
  const isWhole = revision === undefined;
  const all = [
    ...(note && (isWhole || one?.revision === revision) ? ["the maker's note"] : []),
    ...(results > 0 ? [count(results, 'result')] : []),
    ...(isWhole && comments.length > 0 ? [count(comments.length, 'comment')] : []),
  ];
  if (all.length === 0) return [];
  const short = isWhole ? undefined : shortOf(revision);
  const command = one ? commandFor(row, one, short) : `glopper show ${row.id}`;
  return [`Hidden until you have looked at the files: ${all.join(', ')}. Then run: ${command} --all`];
}
