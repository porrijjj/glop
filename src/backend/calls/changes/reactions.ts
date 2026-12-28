/** Lets anybody put an emoji on a comment or a reply, and take it back. It answers nothing and changes no status. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import { commentsOf } from '#backend/files/now.ts';
import { calledOf } from '#backend/files/who.ts';
import { asEmoji, emojiIn } from '#backend/rules/reactions.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownComment } from './shown-comment.ts';
import { signedBy } from './signed.ts';

type Takes = Parameters<Changes<typeof calls.react>>[1];

function reacting(now: Before, takes: Takes, emoji: string) {
  const { comment: id, name } = takes;
  const { record, saved } = changeable(now, name);
  const one = commentsOf(saved).find((comment) => comment.id === id);
  if (!one) throw new Refused(`${saved.text.name} has no comment ${id}`);
  if (one.deleted) throw new Refused(`Comment ${id} was deleted`);
  const who = signedBy(now, takes);
  const { by = [] } = one.reactions?.find((reaction) => reaction.emoji === emoji) ?? {};
  return {
    saved,
    one,
    has: by.includes(calledOf(who)),
    event: { who, comment: id, emoji },
    shown: shownComment(record.id, one.answers ?? id),
  };
}

export const react: Changes<typeof calls.react> = (now, takes, all) => {
  const emoji = emojiIn(takes.emoji);
  if (emoji === undefined) throw new Refused(`${takes.emoji} is not a single emoji. Pass one emoji, such as 👀`);
  const { saved, one, has, event, shown } = reacting(now, takes, emoji);
  if ((one.text ?? one.files) === undefined) throw new Refused(`Comment ${one.id} has no text or files to react to`);
  if (!has) all.happened(saved.kind, saved.place, { what: 'reacted', ...event });
  return shown;
};

/** Also one that only a newer Glopper knows as an emoji. */
export const deleteReaction: Changes<typeof calls.deleteReaction> = (now, takes, all) => {
  const emoji = asEmoji(takes.emoji.trim());
  const { saved, one, has, event, shown } = reacting(now, takes, emoji);
  if (!has) throw new Refused(`You have not reacted to comment ${one.id} with ${emoji}`);
  all.happened(saved.kind, saved.place, { what: 'reaction deleted', ...event });
  return shown;
};
