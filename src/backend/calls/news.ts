/** What became of the questions that somebody asked, so that they hear of it without looking. */
import type { Now } from '#backend/cache/now.ts';
import { userWith } from '#backend/cache/setup.ts';
import { openQuestions, repliesTo, type StoredEvent } from '#backend/cache/stored.ts';
import { calledOf } from '#backend/files/who.ts';
import { triedYou } from '#backend/files/you.ts';
import { meIn } from './agent.ts';
import type { Here } from './here.ts';

/** An open question that has all its answers, or a reply that whoever asked it has not replied to. */
export interface News {
  /** The record that it is on. */
  readonly record: { readonly id: string; readonly name: string };
  /** The ID of the comment or the reply that asks it. */
  readonly question: string;
  /** Who wrote that reply. Left out once everybody has answered. */
  readonly from?: string;
}

/** The last thing that somebody wrote after a question, below the same comment. */
function lastReply(now: Now, { record, row: { comment } }: StoredEvent): StoredEvent | undefined {
  const { id = '', answers } = comment ?? {};
  const replies = repliesTo(now.db, record, answers ?? id);
  return replies
    .slice(replies.findIndex(({ row }) => row.comment?.id === id) + 1)
    .findLast(({ row }) => !row.comment?.deleted && (row.text ?? row.files) !== undefined);
}

function newsOf(now: Now, asked: StoredEvent, me: string): News[] {
  const { id = '', question, deleted } = asked.row.comment ?? {};
  if (deleted) return [];
  const about = {
    record: { id: asked.record, name: now.items.named(asked.record)?.name ?? asked.record },
    question: id,
  };
  if (question?.stands === 'answered') return [about];
  const who = lastReply(now, asked)?.row.who;
  if (!who || calledOf(who) === me) return [];
  const from = calledOf(who);
  return [{ ...about, from: userWith(now.setup, from)?.name ?? from }];
}

/** Of the questions of a user, the oldest first. */
export const newsIn = (now: Now, me: string): News[] =>
  openQuestions(now.db, me).flatMap((asked) => newsOf(now, asked, me));

/** The same for whoever works as `by`, or else for the user of this computer. */
export async function newsFor(here: Here, project: string, by: string | undefined): Promise<News[]> {
  const user = await triedYou(here.keeps);
  return here.ask(project, (now) => {
    const { id: me } = meIn(now, user, by);
    return me === undefined ? [] : newsIn(now, me);
  });
}
