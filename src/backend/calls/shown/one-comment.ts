/** Only one comment or reply, for whoever asks what exactly that means. */
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { eventNamed } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';
import { commentOf } from './comment.ts';
import { Mentioned } from './names.ts';
import { rowOf } from './row.ts';

/** With all that is under it. A reply comes with the comment it is about, and without the other replies. */
export function oneComment(now: Now, called: string, id: string): Given<(typeof show)['gives']> {
  const item = recordNamed(now.db, called);
  const { id: record, name } = now.items.record(item);
  const mentioned = new Mentioned(now);
  const found = eventNamed(now.db, record, id);
  const { answers, deleted } = found?.row.comment ?? {};
  if (deleted) throw new Refused(`Comment ${id} was deleted`);
  const first = answers === undefined ? found : eventNamed(now.db, record, answers);
  const comment = first && commentOf(now, first, mentioned);
  if (!comment) throw new Refused(`${name} has no comment ${id}`);
  const replies = answers === undefined ? comment.replies : comment.replies.filter((one) => one.id === id);
  return {
    version: now.version,
    row: rowOf(now, item, mentioned),
    sections: [],
    problems: [],
    comment: { ...comment, replies },
    names: mentioned.all(),
  };
}
