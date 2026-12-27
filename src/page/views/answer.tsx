/** What answers a comment or a reply that is an event in the activity of several records. */
import type { Event } from '#calls/shapes/activity.ts';
import { useAnswerUnder } from '#page/data/answering.ts';
import { useSettling } from '#page/data/comments.ts';
import { AnswerUnder } from '#page/pieces/comment.tsx';
import { Offered } from './reply-buttons.tsx';

interface Props {
  /** Where the list is. */
  place: string;
  event: Event;
  thread: NonNullable<Event['thread']>;
}

export function AnswerEvent({ place, event, thread }: Props) {
  const { record, deleted: gone, buttons } = event;
  const { comment, resolved, deleted, first } = thread;
  const { text, write, failed, sending, reply } = useAnswerUnder(place, event, thread);
  const settling = useSettling(record, { id: comment, resolved });
  return (
    <AnswerUnder
      {...(buttons && { buttons: <Offered record={record} comment={comment} buttons={buttons} /> })}
      answer={{
        resolved,
        text,
        onChange: write,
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
