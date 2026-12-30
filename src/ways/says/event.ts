import type { Given } from '#calls/call.ts';
import type { event, result } from '#calls/shapes/activity.ts';
import { commentLines, reactionsIn } from './comment.ts';
import { commandFor, few } from './cut.ts';
import { clockOf, dayOf, fileIn, inside, type Words } from './words.ts';

type Event = Given<typeof event>;
type Result = Given<typeof result>;

/** What a reviewer overrode, and why. What the tool said stands among the results. */
export const overriddenLines = ({ overridden = [] }: Pick<Event, 'overridden'>): string[] =>
  overridden.flatMap(({ name, reason }) => `${name} overridden: ${reason}`.split('\n'));

/** What decided it. A tool of the project has no version. */
const toolLine = ({ name, version }: NonNullable<Result['tool']>) =>
  version === undefined ? name : `${name} ${version}`;

/** What a validation found, where, when, and who says so when that is known. */
export function resultLine({ name, outcome, finding, where, file, who, tool, at }: Result, words: Words): string {
  const by = who ? [`by ${words.who(who)}`] : [];
  const said = tool ? [`by ${toolLine(tool)}`, ...by.map((one) => `run ${one}`)] : by;
  const about = [where ?? [], file ? fileIn(file) : [], ...said, dayOf(at)];
  return `${name}, ${outcome} (${about.flat().join(', ')}): ${finding}`;
}

/** The files somebody made, in one line. The key of a step is its stage, after the part it belongs to if it has one. */
function madeLine({ record, made }: Event): string[] {
  if (!made) return [];
  const [stage, ...part] = made.step.split('.').toReversed();
  const step = part.length > 0 ? { stage, part: part.toReversed().join('.') } : { stage };
  return [few(made.files, commandFor({ id: record }, step))];
}

/** The ID to reply to a comment with, or to react to it. */
const idIn = ({ thread, deleted }: Event): string => (thread && !deleted ? ` ${thread.own}` : '');

/** Something that happened, under its day. `isOwn` says that all of the list is about one record, so none is named. */
export function eventLines(event: Event, words: Words, isOwn: boolean): string[] {
  const { at, who, record, says, set, text, files = [], results = [], comment, reactions } = event;
  if (comment && isOwn) return commentLines(comment, words);
  const about = isOwn ? '' : `${words.record(record)}: `;
  const value = set ? ` ${words.value(set.property, set.value)}` : '';
  const by = who ? ` (${words.who(who)})` : '';
  return [
    `${clockOf(at)} ${about}${says}${value}${comment ? '' : idIn(event)}${by}`,
    ...(comment ? inside(commentLines(comment, words).join('\n')) : []), // which has its words and files
    ...(comment || text === undefined ? [] : inside(text)),
    ...[...madeLine(event), ...(comment ? [] : files.map(fileIn))].flatMap((line) => inside(line)),
    ...(reactions && !comment ? inside(reactionsIn(reactions, words)) : []),
    ...overriddenLines(event).flatMap((line) => inside(line)),
    ...results.flatMap((one) => inside(resultLine(one, words))),
  ];
}
