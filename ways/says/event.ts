import type { Given } from '#calls/call.ts';
import type { event, result } from '#calls/shapes/activity.ts';
import { commentLines } from './comment.ts';
import { clockOf, inside, type Words } from './words.ts';

type Event = Given<typeof event>;
type Result = Given<typeof result>;

/** What a validation found, and where. */
export function resultLine({ name, outcome, finding, where, file }: Result): string {
  const place = [where ?? [], file ?? []].flat().join(', ');
  return `${name}, ${outcome}${place === '' ? '' : ` (${place})`}: ${finding}`;
}

/** Something that happened, under its day. `isOwn` says that all of the list is about one record, so none is named. */
export function eventLines(event: Event, words: Words, isOwn: boolean): string[] {
  const { at, who, record, says, text, files = [], results = [], comment } = event;
  if (comment) return commentLines(comment, words);
  const about = isOwn ? '' : `${words.record(record)}: `;
  const by = who ? ` (${words.who(who)})` : '';
  return [
    `${clockOf(at)} ${about}${says}${by}`,
    ...(text === undefined ? [] : inside(text)),
    ...files.flatMap(({ path }) => inside(path)),
    ...results.flatMap((one) => inside(resultLine(one))),
  ];
}
