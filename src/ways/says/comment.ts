import type { Given } from '#calls/call.ts';
import type { comment, knownSpot } from '#calls/shapes/activity.ts';
import { dayOf, fileIn, inside, type Words } from './words.ts';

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

const filesOf = ({ files = [] }: Pick<Comment, 'files'>) => files.map(({ path }) => path);

/** Nothing changes one without words, so that needs no ID. */
function replyLines(reply: Reply, words: Words): string[] {
  const { id, who, text, resolved, edited, deleted } = reply;
  if (deleted && resolved === undefined) return ['This reply was deleted'];
  const did = resolved === undefined ? '' : `${resolved ? 'Resolved' : 'Reopened'} by `;
  const said = [text ?? [], filesOf(reply)].flat().join('\n');
  const by = `${did}${words.who(who)}`;
  return said === '' ? [by] : `${id} ${by}${edited ? ', edited' : ''}: ${said}`.split('\n');
}

/** A comment with its replies. Each begins with the ID to answer or change it with. */
export function commentLines(comment: Comment, words: Words): string[] {
  const { id, at, who, text, resolved, edited, deleted, replies } = comment;
  const said = [text ?? [], filesOf(comment)].flat().join('\n');
  const stands = `${edited ? ', edited' : ''}${resolved ? ', resolved' : ''}`;
  const head = `${id} ${words.who(who)}, ${dayOf(at)}${aboutOf(comment)}${stands}`;
  const [first = '', ...rest] = said.split('\n');
  return [
    ...(deleted ? ['This comment was deleted'] : [`${head}: ${first}`, ...rest.flatMap((line) => inside(line))]),
    ...replies.flatMap((reply) => inside(replyLines(reply, words).join('\n'))),
  ];
}
