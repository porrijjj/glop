/** A comment on a record with its replies, the same in Activity and beside its file, with the same words you have started. */
import type { Comment as Known } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useAnswer } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { Comment, type Answer } from '#page/pieces/comment.tsx';
import type { Fact } from '#page/pieces/facts.tsx';
import { saySpot } from '#page/viewer/spot-words.ts';
import type { Shown } from './facts.tsx';
import { replyOf, wordsOf } from './said-words.tsx';

/** Where in its file it points, and that the file has changed since. */
export const aboutFile = ({ file, earlier }: Known, where = saySpot(file?.spot)): Fact[] => [
  ...(where === undefined ? [] : [{ id: 'spot', value: where, goesOn: true }]),
  ...(earlier === true ? [{ id: 'earlier', value: 'Earlier file' }] : []),
];

interface Props {
  shown: Shown;
  record: RecordId;
  comment: Known;
  /** What it is about, before when it was written. */
  facts: readonly Fact[];
}

export function Said({ shown, record, comment, facts }: Props) {
  const { id, resolved, replies } = comment;
  const { setup } = useProject();
  const [text, write] = useMemory(memory.text, `reply/${id}`);
  const { failed, sending, answer } = useAnswer(record, id);
  const send = async (how: Answer, words: string) => {
    if (await answer(how, words)) write();
  };
  return (
    <Comment
      {...wordsOf(shown, comment, facts)}
      replies={replies.map((reply) => replyOf(shown, reply))}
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

/** What stands before when one beside its file was written: its spot, in words, and that it is about an earlier one. */
export const factsOf = ({ earlier }: Known, where?: string): Fact[] => [
  ...(where === undefined ? [] : [{ id: 'spot', value: where, goesOn: true }]),
  ...(earlier === true ? [{ id: 'earlier', value: 'Earlier file' }] : []),
];
