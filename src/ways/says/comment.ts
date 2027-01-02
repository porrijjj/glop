import type { Given } from '#calls/call.ts';
import type { comment, knownSpot } from '#calls/shapes/activity.ts';
import { count, dayOf, fileIn, inside, sizeOf, type Words } from './words.ts';

type Comment = Given<typeof comment>;
type Reply = Comment['replies'][number];
type Spot = NonNullable<NonNullable<Comment['file']>['spot']>;

const isKnown = (spot: Spot): spot is Given<typeof knownSpot> & Spot =>
  ['time', 'box', 'position'].some((name) => name in spot);

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, '0')}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** Where in a file, for whoever has to act on it. */
function placeOf(spot: Spot): string {
  if (!isKnown(spot)) return JSON.stringify(spot);
  const { time, until, clip, box, position, object } = spot;
  const [left = 0, top = 0, width = 0, height = 0] = box ?? [];
  const size = width > 0 || height > 0 ? `, ${percent(width)} wide and ${percent(height)} tall` : '';
  return [
    ...(time === undefined ? [] : [`at ${clock(time)}${until === undefined ? '' : ` to ${clock(until)}`}`]),
    ...(clip === undefined ? [] : [`of ${clip}`]),
    ...(box ? [`${percent(left)} across and ${percent(top)} down${size}`] : []),
    ...(object === undefined ? [] : [`on ${object}`]),
    ...(position ? [`at ${position.map((one) => one.toFixed(3)).join(', ')}`] : []),
  ].join(' ');
}

function aboutOf({ file, state }: Comment): string {
  if (!file) return '';
  const where = file.spot ? ` (${placeOf(file.spot)})` : '';
  return ` on ${fileIn({ path: file.path, ...(state && { state }) })}${where}`;
}

const filesOf = ({ files = [] }: Pick<Comment, 'files'>) =>
  files.map(({ path, needed, program }) => {
    if (program !== undefined) return `${path} (opens with ${program})`;
    return needed ? `${path} (with ${count(needed.files, 'more file')}, ${sizeOf(needed.bytes)})` : path;
  });

/** What somebody can answer, and who has. */
function optionsIn({ options, other }: NonNullable<Reply['question']>, words: Words): string {
  const all = [...options, { text: 'Other', by: other }].map(({ text, by }) =>
    by.length === 0 ? text : `${text} (${by.map(words.record).join(', ')})`,
  );
  return `Options: ${all.join(' | ')}`;
}

/** What anybody chose for it, and who. */
export const reactionsIn = (reactions: NonNullable<Reply['reactions']>, words: Words) =>
  `Reactions: ${reactions.map(({ emoji, by }) => `${emoji} ${by.map((one) => words.record(String(one))).join(', ')}`).join(' | ')}`;

/** Everything in it, with what others did with it last. */
const saidIn = ({ text, files, question, reactions }: Reply, words: Words): string =>
  [
    text ?? [],
    filesOf({ ...(files && { files }) }),
    question ? optionsIn(question, words) : [],
    reactions ? reactionsIn(reactions, words) : [],
  ]
    .flat()
    .join('\n');

/** Where its question stands, and for whom it waits. */
function asksIn({ question }: Reply, words: Words): string {
  if (!question) return '';
  const { stands, says, missing } = question;
  const names = missing.map(words.record).join(', ');
  const whom = names === '' ? '' : `${stands === 'closed' ? ', unanswered by' : ''} ${names}`;
  return `, ${says.toLowerCase()}${whom}`;
}

/** Nothing changes one without words, so that needs no ID. */
function replyLines(reply: Reply, words: Words): string[] {
  const { id, who, resolved, edited, deleted } = reply;
  if (deleted && resolved === undefined) return ['This reply was deleted'];
  const did = resolved === undefined ? '' : `${resolved ? 'Resolved' : 'Reopened'} by `;
  const said = saidIn(reply, words);
  const by = `${did}${words.who(who)}`;
  if (said === '') return [by];
  const [first = '', ...rest] = said.split('\n');
  return [
    `${id} ${by}${edited ? ', edited' : ''}${asksIn(reply, words)}: ${first}`,
    ...rest.flatMap((line) => inside(line)),
  ];
}

/** What is left of them, as if nobody had written those that are hidden. */
export function withoutHidden(all: readonly Comment[], hidden: readonly string[]): Comment[] {
  const left = <Of extends { readonly id: string }>(those: readonly Of[]) =>
    those.filter(({ id }) => !hidden.includes(id));
  return left(all).map((one) => {
    const replies = left(one.replies);
    const resolved = replies.findLast((reply) => reply.resolved !== undefined)?.resolved ?? false;
    return Object.assign({}, one, { replies, resolved });
  });
}

/** A comment with its replies. Each begins with the ID to answer or change it with. */
export function commentLines(comment: Comment, words: Words): string[] {
  const { id, at, who, resolved, edited, deleted, replies } = comment;
  const stands = `${edited ? ', edited' : ''}${resolved ? ', resolved' : ''}${asksIn(comment, words)}`;
  const head = `${id} ${words.who(who)}, ${dayOf(at)}${aboutOf(comment)}${stands}`;
  const [first = '', ...rest] = saidIn(comment, words).split('\n');
  return [
    ...(deleted ? ['This comment was deleted'] : [`${head}: ${first}`, ...rest.flatMap((line) => inside(line))]),
    ...replies.flatMap((reply) => inside(replyLines(reply, words).join('\n'))),
  ];
}
