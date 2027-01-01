/** Whom something was written to. */
import type { Now } from '#backend/cache/now.ts';
import { eventNamed, repliesTo, type StoredEvent, whoHad } from '#backend/cache/stored.ts';
import { calledOf } from '#backend/files/who.ts';

const isBy = ({ row: { who } }: StoredEvent, user: string): boolean => who !== undefined && calledOf(who) === user;

/** The comment that it is, or that it is below. None for what isn't said in a comment, such as the note of a new status. */
export const threadOf = ({ row: { comment } }: StoredEvent): string | undefined => comment?.answers ?? comment?.id;

/** Whether somebody wrote something in there, or did something with it. */
function isIn({ db }: Now, { record }: StoredEvent, { thread, user }: { thread: string; user: string }): boolean {
  const first = eventNamed(db, record, thread);
  return [...(first ? [first] : []), ...repliesTo(db, record, thread)].some((one) => isBy(one, user));
}

/**
 * Whether somebody else wrote it to this user: a question for them, something below a comment where they said something, or
 * anything about work that is theirs. That is also what was theirs right before, since a note can come with the step that
 * finishes the work or gives it to somebody else.
 */
export function isTo(now: Now, event: StoredEvent, user: string): boolean {
  if (isBy(event, user)) return false;
  const thread = threadOf(event);
  const work = now.items.numbers([event.record]).get(event.record);
  return (
    event.row.comment?.question?.for.includes(user) === true ||
    (thread !== undefined && isIn(now, event, { thread, user })) ||
    (work !== undefined && now.items.assignedTo(user).includes(work)) ||
    whoHad(now.db, event) === user
  );
}
