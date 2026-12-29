/** A comment on a record with its replies, the same in Activity and beside its file, with the same words you have started. */
import type { Comment as Known, Reply } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useSettling } from '#page/data/clicks.ts';
import { replyTo, useReply } from '#page/data/comments.ts';
import { Comment, type Answering } from '#page/pieces/comment.tsx';
import type { Fact } from '#page/pieces/facts.tsx';
import { useAttached } from './attached.tsx';
import { calledIn, type Shown } from './facts.tsx';
import { Asked } from './question.tsx';
import { ReplyWords, useWords } from './said-words.tsx';

interface Props {
  shown: Shown;
  record: RecordId;
  comment: Known;
  /** What it is about, before when it was written. */
  facts: readonly Fact[];
  /** What of it is marked: the comment, a reply, or an answer, which stands in the comment. */
  chosen?: string | undefined;
}

export function Said({ shown, record, comment, facts, chosen }: Props) {
  const { replies } = comment;
  const isReply = replies.some(({ id }) => id === chosen);
  const asks = [comment, ...replies].map(({ question }) => question);
  const { text, write, start, answers, other, leave, failed, sending, reply } = useReply(record, comment, asks);
  const attached = useAttached(replyTo(record, comment.id));
  const settling = useSettling(calledIn(shown, record), comment);
  const words = useWords('comment', { shown, record, said: comment, facts });
  const { resolved } = settling;
  const asked = (question: Reply['question'], { opening, box }: Answering) =>
    question && <Asked {...{ shown, record, question, resolved, other, start, leave, opening, box }} />;
  return (
    <Comment
      {...words}
      chosen={chosen !== undefined && !isReply}
      question={(answering) => asked(comment.question, answering)}
      writes={{
        resolved,
        text,
        answers,
        onChange: write,
        onStart: start,
        onSend: reply,
        attached,
        sending,
        ...(failed !== undefined && { failed }),
        settle: { onPress: settling.press },
      }}
    >
      {(answering) =>
        replies.map((one) => (
          <ReplyWords
            key={one.id}
            shown={shown}
            record={record}
            said={one}
            chosen={one.id === chosen}
            question={asked(one.question, answering)}
            onReply={answering.onReply}
          />
        ))
      }
    </Comment>
  );
}
