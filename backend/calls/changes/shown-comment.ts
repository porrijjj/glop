import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { eventNamed } from '#backend/cache/stored.ts';
import { commentOf } from '#backend/calls/shown/event.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import type { Given } from '#calls/call.ts';
import type { comment as definition } from '#calls/comments.ts';

/** A comment with all its replies, once a change to it is saved. */
export const shownComment =
  (record: string, id: string) =>
  (after: Now): Given<(typeof definition)['gives']> => {
    const found = eventNamed(after.db, record, id);
    const comment = found && commentOf(after, found, new Mentioned(after));
    if (!comment) throw new Refused('The comment was saved, but somebody removed it right after that');
    return { version: after.version, comment };
  };
