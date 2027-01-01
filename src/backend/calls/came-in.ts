/** What comes in for somebody who waits, with all that says it. */
import type { Now } from '#backend/cache/now.ts';
import { eventAt, eventNamed, type StoredEvent } from '#backend/cache/stored.ts';
import { type News, newsIn } from './news.ts';
import { type Noted, noted } from './noted.ts';
import { hiddenFrom } from './shown/first-look.ts';
import { savedStaged } from './shown/saved.ts';
import { isTo, threadOf } from './written-to.ts';

/** What came in below one comment. */
interface Said {
  readonly record: string;
  /** Whether a reviewer should only read it after looking at the files. */
  readonly isHidden: boolean;
  /** The one to show, which is the comment itself when there is more than one thing below it. */
  readonly comment: string;
  /** The questions in there that were answered, or that somebody replied to. */
  readonly news: readonly News[];
}

export type Came = Said | Noted;

/** The IDs of what a user shouldn't read yet about a record. */
function hiddenIn(now: Now, user: string, record: string): ReadonlySet<string> {
  const found = now.items.named(record);
  const own = found && savedStaged(now, found);
  if (!own) return new Set();
  const { notes, comments } = hiddenFrom({ setup: now.setup, me: { id: user } }, own, { me: user, step: undefined });
  return new Set([...notes, ...comments]);
}

/** The ID of an event in its record. */
const ownId = ({ id, record }: StoredEvent): string => id.slice(record.length + 1);

/** Something in a comment. */
interface Part {
  readonly record: string;
  readonly thread: string;
  /** Its own ID, so the same when it is the comment itself. */
  readonly own: string;
}

const partOf = ({ db }: Now, { record: { id: record }, question }: News): Part => ({
  record,
  own: question,
  thread: eventNamed(db, record, question)?.row.comment?.answers ?? question,
});

/**
 * Given the numbers that new events have in the cache, those for this user. What is below one comment comes together. Questions
 * of theirs that have all answers count until they are closed.
 */
export function cameIn(now: Now, user: string, items: readonly number[]): Came[] {
  const fresh = items
    .map((item) => ({ item, event: eventAt(now.db, item) }))
    .filter(({ event }) => isTo(now, event, user));
  const news = newsIn(now, user).map((one) => ({ one, part: partOf(now, one) }));
  const answered = news.flatMap(({ one, part }) => (one.from === undefined ? part : []));
  const written = fresh.flatMap(({ event }): Part[] => {
    const thread = threadOf(event);
    return thread === undefined ? [] : [{ record: event.record, thread, own: ownId(event) }];
  });
  const all = Map.groupBy([...answered, ...written], ({ record, thread }) => `${record}/${thread}`);
  const said = Array.from(all.values(), (parts): Said => {
    const [{ record, thread, own } = { record: '', thread: '', own: '' }] = parts;
    const about = news.filter(({ part }) => part.record === record && part.thread === thread);
    return {
      record,
      comment: new Set(parts.map((part) => part.own)).size > 1 ? thread : own,
      isHidden: about.length === 0 && parts.some((part) => hiddenIn(now, user, record).has(part.own)),
      news: about.map(({ one }) => one),
    };
  });
  const notes = fresh
    .filter(({ event }) => threadOf(event) === undefined)
    .map(({ item, event }) => noted(now, item, hiddenIn(now, user, event.record).has(ownId(event))));
  return [...said, ...notes];
}
