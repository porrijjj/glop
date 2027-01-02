import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { eventNamed } from '#backend/cache/stored.ts';
import { commentOf } from '#backend/calls/shown/comment.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import type { Change } from '#backend/files/change.ts';
import type { Given } from '#calls/call.ts';
import type { comment as definition } from '#calls/comments.ts';

/** A comment with all its replies, once a change to it is saved. `said` is the one of them that is new, and `lacking` what isn't attached with that. */
export const shownComment =
  (record: string, id: string, said?: string, lacking: readonly string[] = []) =>
  (after: Now): Given<(typeof definition)['gives']> => {
    const found = eventNamed(after.db, record, id);
    const comment = found && commentOf(after, found, new Mentioned(after));
    if (!comment) throw new Refused('The comment was deleted before it could be returned');
    return {
      version: after.version,
      comment,
      ...(said !== undefined && { said }),
      ...(lacking.length > 0 && { lacking: [...lacking] }),
    };
  };

/**
 * The same once it is as somebody wants it. When it was so already, nothing is saved, so whoever lost the answer to a call can
 * send it again.
 */
export function settledComment(shown: ReturnType<typeof shownComment>, all: Change) {
  const isNew = all.writes.length > 0;
  return (after: Now) => ({ ...shown(after), isNew });
}
