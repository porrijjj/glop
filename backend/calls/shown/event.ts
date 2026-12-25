/** Something that happened, the way Activity shows it. */
import type { Now } from '#backend/cache/now.ts';
import { type EventRow, eventAt, repliesTo, type StoredEvent } from '#backend/cache/stored.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Given } from '#calls/call.ts';
import type { event } from '#calls/shapes/activity.ts';
import { shownSmall } from './cover.ts';
import { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import { jsonOf, resultOf } from './results.ts';
import { whoIn } from './who.ts';

type Event = Given<typeof event>;
type Comment = NonNullable<Event['comment']>;

/** The folder of the files that a record lists, and its area. */
const homeOf = ({ items }: Now, record: string) => items.named(record)?.row.folder;

/** What a comment and a reply have in common. */
function saidIn(now: Now, { order, row }: StoredEvent, folder: string | undefined, mentioned: Mentioned) {
  const { who, text, files = [] } = row;
  const shown = new Files(now, folder, files);
  return {
    at: row.at ?? order,
    ...(who && { who: whoIn(now, who, mentioned) }),
    ...(text !== undefined && { text }),
    ...(files.length > 0 && { files: files.map((file) => shown.show(file)) }),
  };
}

function fileOf(now: Now, { file }: NonNullable<EventRow['comment']>, folder: string | undefined): Partial<Comment> {
  if (!file) return {};
  const { step, path, name, sha256, spot } = file;
  const files = new Files(now, folder, []);
  const isLink = isAddress(path);
  const mark = isLink ? undefined : files.seen(path)?.found?.sha256;
  const place = isLink ? path : files.placeOf(path);
  const called = shownSmall(now, { path: place, ...(name !== undefined && { name }) }).name;
  return {
    file: { step, path: place, name: called, mark: sha256, ...(spot && { spot: jsonOf(spot) }) },
    ...(!isLink && mark !== sha256 && { earlier: true }),
  };
}

/** A comment with its replies. */
export function commentOf(now: Now, found: StoredEvent, mentioned: Mentioned): Comment | undefined {
  const { comment } = found.row;
  if (!comment || comment.answers !== undefined) return undefined;
  const folder = homeOf(now, found.record);
  const replies = repliesTo(now.db, found.record, comment.id).map((reply) => {
    const { id = '', resolved } = reply.row.comment ?? {};
    return Object.assign({ id }, saidIn(now, reply, folder, mentioned), resolved === undefined ? {} : { resolved });
  });
  return {
    id: comment.id,
    ...saidIn(now, found, folder, mentioned),
    ...fileOf(now, comment, folder),
    resolved: replies.findLast((reply) => reply.resolved !== undefined)?.resolved ?? false,
    replies,
  };
}

/** `owner` is the record whose own activity this is in. There a comment has its replies. Anywhere else each is an event itself. */
export function eventOf(now: Now, item: number, mentioned: Mentioned, owner?: string): Event {
  const found = eventAt(now.db, item);
  const { id, record, name, order, row } = found;
  const { who, whom, status, workflow, text, files = [], made, results, beside = [] } = row;
  const comment = record === owner ? commentOf(now, found, mentioned) : undefined;
  const shown = new Files(now, homeOf(now, record), [
    ...files,
    ...beside,
    ...(results ?? []).flatMap((one) => one.evidence ?? []),
  ]);
  const validations = [...now.setup.areas.values()].flatMap(({ area }) => area.validations);
  const around = { now, files: shown, validations, mentioned };
  return {
    id,
    at: row.at ?? order,
    ...(who && { who: whoIn(now, who, mentioned) }),
    record: mentioned.add(record),
    says: name,
    ...(whom !== undefined && { whom: mentioned.add(whom) }),
    ...(status !== undefined && { status }),
    ...(workflow !== undefined && { workflow }),
    ...(comment
      ? { comment }
      : {
          ...(text !== undefined && { text }),
          ...(files.length > 0 && { files: files.map((file) => shown.show(file, { isProof: results !== undefined })) }),
        }),
    ...(made && {
      made: { ...made, files: made.files.map((file) => (isAddress(file) ? file : shown.placeOf(file))) },
    }),
    ...(results && {
      results: results.map((one) => resultOf(one, beside, around)),
    }),
  };
}
