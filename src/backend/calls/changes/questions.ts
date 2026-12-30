/** What becomes of a question: its answers, and that whoever asked it has closed it. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import { calledIn, instead } from '#backend/calls/meant.ts';
import { calledOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { asked, type Takes } from './question-asked.ts';
import { say } from './say.ts';
import { settledComment } from './shown-comment.ts';
import { userIn } from './signed.ts';

/** With the option that somebody has chosen. Only a user on the team has a picture to put on one. */
function answering(now: Before, takes: Takes) {
  const found = asked(now, takes);
  const user = userIn(now, calledOf(found.event.who));
  return { ...found, before: found.one.answered?.find(({ by }) => by === user)?.option };
}

/** Refuses to change an answer that has to stay. */
function refuseClosed({ one, first, question, resolved, thread }: ReturnType<typeof asked>) {
  const { id } = one;
  if (one.closed) throw new Refused(`Question ${id} is closed and can no longer be answered`);
  if (first.deleted) throw new Refused(`Comment ${thread} was deleted`);
  if (resolved) throw new Refused(`Comment ${thread} is resolved. Reopen it first`);
  if (question.stands === 'closed')
    throw new Refused(`None of the users asked in question ${id} are still on the team`);
}

/** Every question has it. Whoever chooses it says in a reply what they mean. */
const OTHER = { id: 'other', name: 'Other' };

export const answer: Changes<typeof calls.answer> = (now, takes, all) => {
  const own = answering(now, takes);
  const { saved, before, options, thread, event, shown } = own;
  const { option: called, text, ...rest } = takes;
  const named = [...options.map((option) => ({ id: option, name: option })), OTHER];
  const found = calledIn(named, called);
  if (!found) throw new Refused(`Unknown option ${called}${instead(named)}`);
  const option = found === OTHER ? null : found.id;
  if (option === null && text === undefined && rest.added === undefined)
    throw new Refused('Provide text when answering with other');
  if (option !== null && (text ?? rest.added) !== undefined)
    throw new Refused('Text is only allowed with other. Use glopper reply to say more');
  if (option !== before || option === null) refuseClosed(own);
  const said = option === null ? say(now, { ...rest, text }, all, { answers: thread }, () => ({})) : shown;
  if (option !== before) all.happened(saved.place, { what: 'answered', ...event, option });
  return settledComment(said, all);
};

export const deleteAnswer: Changes<typeof calls.deleteAnswer> = (now, takes, all) => {
  const own = answering(now, takes);
  const { saved, before, event, shown } = own;
  if (before !== undefined) {
    refuseClosed(own);
    all.happened(saved.place, { what: 'answer deleted', ...event });
  }
  return settledComment(shown, all);
};

export const closeQuestion: Changes<typeof calls.closeQuestion> = (now, takes, all) => {
  const { saved, one, question, event, shown } = asked(now, takes);
  const { comment: id } = takes;
  if (one.who?.by !== calledOf(event.who))
    throw new Refused(`Question ${id} was asked by another user. You can only close your own questions`);
  if (question.stands !== 'closed') all.happened(saved.place, { what: 'question closed', ...event });
  return settledComment(shown, all);
};
