/** What answers a comment or a reply that is an event in the activity of several records. */
import type { Event } from '#calls/shapes/activity.ts';
import { useAnswerUnder } from '#page/data/answering.ts';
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
  const { comment, resolved, deleted } = thread;
  const { text, write, failed, sending, answer } = useAnswerUnder(place, event, thread);
  return (
    <AnswerUnder
      {...(buttons && { buttons: <Offered record={record} comment={comment} buttons={buttons} /> })}
      answer={{
        resolved,
        text,
        onChange: write,
        onSend: (how, written) => void answer(how, written),
        sending,
        ...(failed !== undefined && { failed }),
      }}
      {...(gone && { gone })}
      {...(deleted && { deleted })}
    />
  );
}
