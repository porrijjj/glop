import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { commentLines } from './comment.ts';
import { rowLine } from './row.ts';
import { Words } from './words.ts';

/** From so many words on a shorter text is easier to start from. */
const LONG = 120;

/** Only advice. Nothing is ever refused for being long. */
function adviceOn(text: string | null | undefined): string[] {
  const many = text?.split(/\s+/u).length ?? 0;
  return many > LONG ? [`That is ${many} words. Aim for around 80 words to keep it concise.`] : [];
}

type Changed = Given<(typeof calls.set)['gives']>;

/** The record as it is now. */
export const recordText = ({ row, names }: Changed, { project }: Around): string[] => [
  rowLine(row, new Words(project, names)),
];
export const describedText = (
  changed: Changed,
  around: Around,
  { description }: { readonly description?: string | null | undefined },
): string[] => [...recordText(changed, around), ...adviceOn(description)];

/** The comment as it is now, with its replies. */
export const commentText = (
  { comment }: Given<(typeof calls.comment)['gives']>,
  { project }: Around,
  { text }: { readonly text?: string | undefined },
): string[] => [...commentLines(comment, new Words(project, {})), ...adviceOn(text)];
