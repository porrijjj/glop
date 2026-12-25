/** A comment on a record with its replies, the same in Activity and beside its file, with the same words you have started. */
import type { Comment as Shown } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useAnswer } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Comment, type Answer } from '#page/pieces/comment.tsx';
import type { Fact } from '#page/pieces/facts.tsx';
import { useWords } from './said-words.tsx';

interface Props {
  record: RecordId;
  comment: Shown;
  /** What it is about, before when it was written. */
  facts: readonly Fact[];
}

export function Said({ record, comment, facts }: Props) {
  const { id, resolved, replies } = comment;
  const { setup } = useProject();
  const [text, write] = useMemory(memory.text, `reply/${id}`);
  const { failed, sending, answer } = useAnswer(record, id);
  const { wordsOf, replyOf } = useWords();
  const send = async (how: Answer, words: string) => {
    if (await answer(how, words)) write();
  };
  return (
    <Comment
      {...wordsOf(comment, facts)}
      replies={replies.map((reply) => replyOf(reply))}
      {...(setup.you !== null && {
        answer: {
          resolved,
          text,
          onChange: write,
          onSend: (how, words) => void send(how, words),
          sending,
          ...(failed !== undefined && { failed }),
        },
      })}
    />
  );
}
