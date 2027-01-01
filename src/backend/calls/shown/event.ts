/** Something that happened, the way Activity shows it. */
import type { Now } from '#backend/cache/now.ts';
import { eventAt, eventNamed, repliesTo, type StoredEvent } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { event } from '#calls/shapes/activity.ts';
import { commentOf, questionOf, reactionsOf } from './comment.ts';
import { filesOf } from './files-of.ts';
import type { Mentioned } from './names.ts';
import { overriddenIn, resultOf } from './results.ts';
import { valueOf } from './row.ts';
import { whoIn } from './who.ts';

type Event = Given<typeof event>;

/** The comment that a reply is about, or itself. */
const firstOf = (now: Now, found: StoredEvent): StoredEvent | undefined =>
  found.row.comment?.answers === undefined ? found : eventNamed(now.db, found.record, found.row.comment.answers);

const isSaid = ({ row: { text, files, comment } }: StoredEvent) => (text ?? files) !== undefined && !comment?.deleted;

function threadOf(now: Now, { row: { comment: said } }: StoredEvent, first: StoredEvent | undefined): Event['thread'] {
  const { id: comment, answers, deleted } = first?.row.comment ?? {};
  if (!first || !said || comment === undefined || answers !== undefined) return undefined;
  const replies = repliesTo(now.db, first.record, comment);
  const newest = replies.findLast(isSaid) ?? first;
  const resolved = replies.findLast(({ row }) => row.comment?.resolved !== undefined)?.row.comment?.resolved ?? false;
  return { comment, own: said.id, resolved, ...(deleted && { deleted }), first: first.id, newest: newest.id };
}

/** The value it says, with every choice it names mentioned. */
function setOf({ setup }: Now, { property: id, facts }: NonNullable<StoredEvent['row']['set']>, mentioned: Mentioned) {
  const property = setup.collections.properties.find((one) => one.id === id);
  const all = new Map(Object.entries(facts).map(([key, fact]) => [key, [fact].flat()]));
  const values = all.get(id) ?? [];
  if (property?.kind === 'choice') for (const choice of values) mentioned.add(String(choice));
  const value = property && valueOf(property, values, all);
  return value === undefined ? {} : { set: { property: id, value } };
}

/**
 * `owner` is the record whose own activity this is in. There a comment has its replies. Anywhere else each is an event itself,
 * and only a question has its whole thread too, so whoever asked can see there what else was said.
 */
export function eventOf(now: Now, item: number, mentioned: Mentioned, owner?: string): Event {
  const found = eventAt(now.db, item);
  const { id, record, name, order, row } = found;
  const { who, set, status, workflowProgress, text, files = [], made, results, beside = [] } = row;
  const first = row.comment && firstOf(now, found);
  const comment = first && (record === owner || row.comment?.question) ? commentOf(now, first, mentioned) : undefined;
  const thread = record === owner ? undefined : threadOf(now, found, first);
  const { edited, deleted } = row.comment ?? {};
  const shown = filesOf(now, record, [...files, ...beside, ...(results ?? []).flatMap((one) => one.evidence ?? [])]);
  const extensions = Array.from(now.setup.withTypes.values(), ({ extension }) => extension);
  const validations = [...extensions.flatMap((one) => one.validations), ...now.setup.own.named.validations];
  const tools = [...extensions.flatMap((one) => one.tools), ...now.setup.own.named.tools];
  const around = { now, files: shown, validations, tools, mentioned };
  return {
    id,
    at: row.at ?? order,
    ...(who && { who: whoIn(now, who, mentioned) }),
    record: mentioned.add(record),
    says: now.all.withNames(set?.says ?? name),
    ...(set && setOf(now, set, mentioned)),
    ...(status !== undefined && { status }),
    ...(workflowProgress !== undefined && { workflowProgress }),
    ...(comment && { comment }),
    ...(comment && record === owner
      ? {}
      : {
          ...(text !== undefined && { text: mentioned.text(text) }),
          ...(edited && { edited }),
          ...(deleted && { deleted }),
          ...(thread && { thread }),
          ...questionOf(row, mentioned),
          ...reactionsOf(row, mentioned),
          ...(files.length > 0 && { files: files.map((file) => shown.show(file, { isProof: results !== undefined })) }),
        }),
    ...(made && {
      made: { ...made, files: made.files.map((file) => shown.placeOf(file)) },
    }),
    ...(results && {
      results: results.map((one) => resultOf(one, beside, around)),
    }),
    ...overriddenIn(row, around),
  };
}
