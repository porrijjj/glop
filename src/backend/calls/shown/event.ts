/** Something that happened, the way Activity shows it. */
import type { Now } from '#backend/cache/now.ts';
import { eventAt, eventNamed, type StoredEvent } from '#backend/cache/stored.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Given } from '#calls/call.ts';
import type { event } from '#calls/shapes/activity.ts';
import { buttonsOf, commentOf } from './comment.ts';
import { filesOf } from './files-of.ts';
import type { Mentioned } from './names.ts';
import { resultOf } from './results.ts';
import { whoIn } from './who.ts';

type Event = Given<typeof event>;

/** The comment that a reply is about, or itself. */
const threadOf = (now: Now, found: StoredEvent): StoredEvent | undefined =>
  found.row.comment?.answers === undefined ? found : eventNamed(now.db, found.record, found.row.comment.answers);

/**
 * `owner` is the record whose own activity this is in. There a comment has its replies. Anywhere else each is an event itself,
 * and only what asked for a response has its whole thread too, so whoever asked can see the answer there.
 */
export function eventOf(now: Now, item: number, mentioned: Mentioned, owner?: string): Event {
  const found = eventAt(now.db, item);
  const { id, record, name, order, row } = found;
  const { who, whom, status, workflow, text, files = [], made, results, beside = [], response } = row;
  const thread = record === owner ? found : response && threadOf(now, found);
  const comment = thread && commentOf(now, thread, mentioned);
  const buttons = buttonsOf(row);
  const { edited } = row.comment ?? {};
  const shown = filesOf(now, record, [...files, ...beside, ...(results ?? []).flatMap((one) => one.evidence ?? [])]);
  const validations = [...now.setup.withAssets.values()].flatMap(({ extension }) => extension.validations);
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
    ...(comment && { comment }),
    ...(comment && record === owner
      ? {}
      : {
          ...(text !== undefined && { text }),
          ...(edited && { edited }),
          ...(buttons && { buttons }),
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
