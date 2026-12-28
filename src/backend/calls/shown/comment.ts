/** What people and agents said about a record. */
import type { Now } from '#backend/cache/now.ts';
import { type EventRow, repliesTo, type StoredEvent } from '#backend/cache/stored.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Given } from '#calls/call.ts';
import type { comment as shape } from '#calls/shapes/activity.ts';
import { shownSmall } from './cover.ts';
import { filesOf } from './files-of.ts';
import type { Mentioned } from './names.ts';
import { jsonOf } from './results.ts';
import { whoIn } from './who.ts';

type Comment = Given<typeof shape>;

/** What it asks, as far as it is a question. */
export function questionOf({ comment }: EventRow, mentioned: Mentioned): Pick<Comment, 'question'> {
  const { id, question } = comment ?? {};
  if (id === undefined || !question) return {};
  const { stands, missing, options, other } = question;
  return {
    question: {
      id,
      stands,
      missing: missing.map(mentioned.add),
      options: options.map(({ text, by }) => ({ text, by: by.map(mentioned.add) })),
      other: other.map(mentioned.add),
    },
  };
}

/** What anybody chose for it. */
export function reactionsOf({ comment }: EventRow, mentioned: Mentioned): Pick<Comment, 'reactions'> {
  const { reactions } = comment ?? {};
  return reactions ? { reactions: reactions.map(({ emoji, by }) => ({ emoji, by: by.map(mentioned.add) })) } : {};
}

/** What a comment and a reply have in common. */
function saidIn(now: Now, { record, order, row }: StoredEvent, mentioned: Mentioned) {
  const { who, text, files = [], comment: { edited, deleted } = {} } = row;
  const shown = filesOf(now, record, files);
  return {
    at: row.at ?? order,
    ...(who && { who: whoIn(now, who, mentioned) }),
    ...(text !== undefined && { text }),
    ...(files.length > 0 && { files: files.map((file) => shown.show(file)) }),
    ...(edited && { edited }),
    ...(deleted && { deleted }),
    ...questionOf(row, mentioned),
    ...reactionsOf(row, mentioned),
  };
}

function fileOf(now: Now, { file }: NonNullable<EventRow['comment']>, record: string): Partial<Comment> {
  if (!file) return {};
  const { step, path, name, sha256, spot } = file;
  const files = filesOf(now, record);
  const isLink = isAddress(path);
  const state = isLink ? undefined : files.since(path, sha256);
  const place = isLink ? path : files.placeOf(path);
  const called = shownSmall(now, { path: place, ...(name !== undefined && { name }) }).name;
  return {
    file: { step, path: place, name: called, mark: sha256, ...(spot && { spot: jsonOf(spot) }) },
    ...(state && { state }),
  };
}

/** A comment with its replies. */
export function commentOf(now: Now, found: StoredEvent, mentioned: Mentioned): Comment | undefined {
  const { comment } = found.row;
  if (!comment || comment.answers !== undefined) return undefined;
  const replies = repliesTo(now.db, found.record, comment.id).map((reply) => {
    const { id = '', resolved } = reply.row.comment ?? {};
    return Object.assign({ id }, saidIn(now, reply, mentioned), resolved === undefined ? {} : { resolved });
  });
  return {
    id: comment.id,
    ...saidIn(now, found, mentioned),
    ...fileOf(now, comment, found.record),
    resolved: replies.findLast((reply) => reply.resolved !== undefined)?.resolved ?? false,
    replies,
  };
}
