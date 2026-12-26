/** Something that happened, the way Activity shows it. */
import type { Now } from '#backend/cache/now.ts';
import { eventAt } from '#backend/cache/stored.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Given } from '#calls/call.ts';
import type { event } from '#calls/shapes/activity.ts';
import { commentOf } from './comment.ts';
import { filesOf } from './files-of.ts';
import type { Mentioned } from './names.ts';
import { resultOf } from './results.ts';
import { whoIn } from './who.ts';

type Event = Given<typeof event>;

/** `owner` is the record whose own activity this is in. There a comment has its replies. Anywhere else each is an event itself. */
export function eventOf(now: Now, item: number, mentioned: Mentioned, owner?: string): Event {
  const found = eventAt(now.db, item);
  const { id, record, name, order, row } = found;
  const { who, whom, status, workflow, text, files = [], made, results, beside = [] } = row;
  const comment = record === owner ? commentOf(now, found, mentioned) : undefined;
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
    ...(comment
      ? { comment }
      : {
          ...(text !== undefined && { text }),
          ...(edited && { edited }),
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
