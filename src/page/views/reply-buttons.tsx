/** The replies that a comment offers. Each gives one in your name, just as if you had typed it. */
import type { Comment } from '#calls/shapes/activity.ts';
import type { CommentId, RecordId } from '#calls/shapes/ids.ts';
import { useReplyButtons } from '#page/data/comments.ts';
import { ReplyButtons } from '#page/pieces/comment-words.tsx';

interface Props {
  record: RecordId;
  comment: CommentId;
  buttons: NonNullable<Comment['buttons']>;
}

export function Offered({ record, comment, buttons }: Props) {
  const { press, failed } = useReplyButtons(record, comment);
  return <ReplyButtons texts={buttons} onPress={(text) => void press(text)} failed={failed} />;
}
