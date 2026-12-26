/** The box above the log of a record. What you write there shows as part of the log. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { useNewComment } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { NewComment } from '#page/pieces/comment.tsx';

export function Write({ record }: { record: RecordId }) {
  const place = `say/${record}`;
  const [text = '', write] = useMemory(memory.text, place);
  const { failed, sending, add } = useNewComment(record, place);
  const send = async (words: string) => {
    if (await add(words)) write();
  };
  return (
    <NewComment
      label="Write a comment"
      text={text}
      onChange={write}
      onSend={(words) => void send(words)}
      sending={sending}
      {...(failed !== undefined && { failed })}
    />
  );
}
