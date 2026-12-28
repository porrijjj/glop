/** What answers a comment or a reply that is an event in the activity of several records. */
import type { ReactNode } from 'react';
import type { Event } from '#calls/shapes/activity.ts';
import { replyTo, useCommentLink, useSettling } from '#page/data/comments.ts';
import { useReplyUnder } from '#page/data/replying.ts';
import { Answered } from '#page/pieces/comment.tsx';
import { useAttached } from './attached.tsx';
import type { Shown } from './facts.tsx';
import { Asked } from './question.tsx';
import { useReactions } from './reactions.tsx';

interface Props {
  shown: Shown;
  /** Where the list is. */
  place: string;
  event: Event;
  thread: NonNullable<Event['thread']>;
  /** Draws the words, with the bar over them and the rest under them. */
  children: (bar: ReactNode, under: ReactNode) => ReactNode;
}

export function AnsweredEvent({ shown, place, event, thread, children }: Props) {
  const { record, deleted: gone, question } = event;
  const { own: said, comment, resolved, deleted, first } = thread;
  const { text, write, start, answers, other, leave, failed, sending, reply } = useReplyUnder(place, event, thread);
  const attached = useAttached(replyTo(record, comment));
  const settling = useSettling(record, { id: comment, resolved });
  const reactions = useReactions(shown, record, said, event.reactions);
  const link = useCommentLink(record, shown.names[record]?.name, { id: said });
  const isFirst = event.id === first;
  return (
    <Answered
      kind={isFirst ? 'comment' : 'reply'}
      reactions={reactions}
      link={link}
      {...(question && {
        question: ({ opening, box }) => <Asked {...{ shown, record, question, other, start, leave, opening, box }} />,
      })}
      writes={{
        resolved,
        text,
        answers,
        onChange: write,
        onStart: start,
        onSend: (written) => void reply(written),
        attached,
        sending,
        ...(failed !== undefined && { failed }),
        // It is about the comment, so it stands on that and not on its replies
        ...(isFirst && { settle: { onPress: () => void settling.press(), failed: settling.failed } }),
      }}
      {...(gone && { gone })}
      {...(deleted && { deleted })}
    >
      {children}
    </Answered>
  );
}
