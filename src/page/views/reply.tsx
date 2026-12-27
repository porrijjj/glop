/** What answers a comment or a reply that is an event in the activity of several records. */
import type { Event } from '#calls/shapes/activity.ts';
import { useSettling } from '#page/data/comments.ts';
import { useReplyUnder } from '#page/data/replying.ts';
import { ReplyUnder } from '#page/pieces/comment.tsx';
import type { Shown } from './facts.tsx';
import { Asked } from './question.tsx';

interface Props {
  shown: Shown;
  /** Where the list is. */
  place: string;
  event: Event;
  thread: NonNullable<Event['thread']>;
}

export function ReplyEvent({ shown, place, event, thread }: Props) {
  const { record, deleted: gone, question } = event;
  const { comment, resolved, deleted, first } = thread;
  const { text, write, start, other, leave, failed, sending, reply } = useReplyUnder(place, event, thread);
  const settling = useSettling(record, { id: comment, resolved });
  return (
    <ReplyUnder
      {...(question && {
        question: (answering) => <Asked {...{ shown, record, question, other, start, leave, ...answering }} />,
      })}
      writes={{
        resolved,
        text,
        answers: other !== undefined,
        onChange: write,
        onStart: start,
        onSend: (written) => void reply(written),
        sending,
        ...(failed !== undefined && { failed }),
        // It is about the comment, so it stands on that and not on its replies
        ...(event.id === first && { settle: { onPress: () => void settling.press(), failed: settling.failed } }),
      }}
      {...(gone && { gone })}
      {...(deleted && { deleted })}
    />
  );
}
