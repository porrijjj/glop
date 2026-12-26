/** A comment on a record with its replies, the same in Activity and beside its file, with the same words you have started. */
import type { Comment as Known } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useAnswer } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Comment, type Answer } from '#page/pieces/comment.tsx';
import type { Fact } from '#page/pieces/facts.tsx';
import { saySpot } from '#page/viewer/spot-words.ts';
import type { Shown } from './facts.tsx';
import { ReplyWords, useWords } from './said-words.tsx';

/** Where in its file it points, and that the file isn't what it was. */
export const aboutFile = ({ file, state }: Pick<Known, 'file' | 'state'>, where = saySpot(file?.spot)): Fact[] => [
  ...(where === undefined ? [] : [{ id: 'spot', value: where, goesOn: true }]),
  ...(state ? [{ id: 'earlier', value: 'Previous file' }] : []),
];

interface Props {
  shown: Shown;
  record: RecordId;
  comment: Known;
  /** What it is about, before when it was written. */
  facts: readonly Fact[];
}

export function Said({ shown, record, comment, facts }: Props) {
  const { id, resolved, deleted = false, replies } = comment;
  const place = `reply/${id}`;
  const [text, write] = useMemory(memory.text, place);
  const { failed, sending, answer } = useAnswer(record, id, place);
  const words = useWords({ shown, record, said: comment, facts });
  const send = async (how: Answer, written: string) => {
    if (await answer(how, written)) write();
  };
  return (
    <Comment
      {...words}
      {...(!deleted && {
        answer: {
          resolved,
          text,
          onChange: write,
          onSend: (how, written) => void send(how, written),
          sending,
          ...(failed !== undefined && { failed }),
        },
      })}
    >
      {replies.map((reply) => (
        <ReplyWords key={reply.id} shown={shown} record={record} said={reply} />
      ))}
    </Comment>
  );
}
