/** What becomes of a question: its answers, and that whoever asked it no longer waits for them. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import { calledIn, instead } from '#backend/calls/meant.ts';
import { calledOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { asked, type Takes } from './question-asked.ts';
import { say } from './say.ts';
import { userIn } from './signed.ts';

/** Only a user on the team has a picture to put on an option. */
function answering(now: Before, takes: Takes) {
  const found = asked(now, takes);
  const { one, first, question, resolved, thread, event } = found;
  const { comment: id } = takes;
  const user = userIn(now, calledOf(event.who));
  if (one.cleared) throw new Refused(`Question ${id} was cleared, so nobody can answer it any more`);
  if (first.deleted) throw new Refused(`Comment ${thread} was deleted`);
  if (resolved) throw new Refused(`Comment ${thread} is resolved. Use glopper reopen before answering`);
  if (!question.isOpen) throw new Refused(`Nobody that question ${id} is for is still on the team`);
  return { ...found, before: one.answered?.find(({ by }) => by === user)?.option };
}

/** Whoever chooses it says in a reply what they mean. Only some questions offer it. */
const OTHER = { id: 'other', name: 'Other' };

export const answer: Changes<typeof calls.answer> = (now, takes, all) => {
  const { saved, before, options, other, thread, event, shown } = answering(now, takes);
  const { option: called, text, ...rest } = takes;
  const named = [...options.map((option) => ({ id: option, name: option })), ...(other ? [OTHER] : [])];
  const found = calledIn(named, called);
  if (!found) throw new Refused(`Unknown option ${called}${instead(named)}`);
  const option = found === OTHER ? null : found.id;
  if (option === null && text === undefined) throw new Refused('Say what you mean instead when you answer with other');
  if (option !== null && text !== undefined)
    throw new Refused('Text goes only with other. Use glopper reply to say something besides your answer');
  if (text !== undefined) say(now, { ...rest, text }, all, { answers: thread }, () => ({}));
  if (option !== before) all.happened(saved.kind, saved.place, { what: 'answered', ...event, option });
  return shown;
};

export const deleteAnswer: Changes<typeof calls.deleteAnswer> = (now, takes, all) => {
  const { saved, before, event, shown } = answering(now, takes);
  if (before === undefined) throw new Refused(`You have no answer to question ${takes.comment} to take back`);
  all.happened(saved.kind, saved.place, { what: 'answer deleted', ...event });
  return shown;
};

export const clearQuestion: Changes<typeof calls.clearQuestion> = (now, takes, all) => {
  const { saved, one, question, event, shown } = asked(now, takes);
  const { comment: id } = takes;
  if (one.who?.by !== calledOf(event.who))
    throw new Refused(`Question ${id} belongs to another user. You can only clear your own questions`);
  if (question.stands !== 'awaiting') throw new Refused(`Question ${id} is not awaiting an answer`);
  all.happened(saved.kind, saved.place, { what: 'question cleared', ...event });
  return shown;
};
