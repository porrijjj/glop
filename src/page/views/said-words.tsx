/** What somebody said in a comment or a reply. You can change your own there, with the same words you have started. */
import type { ReactNode } from 'react';
import type { Reply } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useCommentLink, useIsYours, useOwnComment } from '#page/data/comments.ts';
import { CommentWords, type CommentWordsProps } from '#page/pieces/comment-words.tsx';
import type { Fact } from '#page/pieces/facts.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import type { Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { ByWhom, moreAbout } from './who.tsx';

interface Props {
  shown: Shown;
  record: RecordId;
  said: Reply;
  /** What it is about, before when it was written. */
  facts?: readonly Fact[];
}

interface ReplyProps extends Props {
  question: ReactNode;
}

export function ReplyWords({ question, ...props }: ReplyProps) {
  const { resolved } = props.said;
  return (
    <CommentWords
      kind="reply"
      {...useWords(props)}
      {...(resolved !== undefined && { did: DID[`${resolved}`] })}
      question={question}
    />
  );
}
const DID = { true: 'resolved this', false: 'reopened this' };

/** What the piece for it gets. */
export function useWords({ shown, record, said, facts = NONE }: Props): Omit<CommentWordsProps, 'kind' | 'question'> {
  const { who, text, files, at, edited, deleted = false } = said;
  const own = useOwn(record, said);
  const link = useCommentLink(record, shown.names[record]?.name, said);
  // Whoever resolves or reopens a comment without a word has written nothing. What is deleted may still be in the middle of a change
  const isYours = useIsYours()(said) && (deleted || (text ?? files) !== undefined);
  return {
    ...(who && { who: <ByWhom shown={shown} who={who} /> }),
    ...(text !== undefined && { text: <Markdown text={text} wide /> }),
    ...(files && { files: <Files files={files} /> }),
    line: { facts, at, link, ...(edited && { edited }), ...(who && moreAbout(shown, who)) },
    deleted,
    ...(isYours && { own }),
  };
}
const NONE: readonly Fact[] = [];

function useOwn(record: RecordId, said: Reply) {
  const { text: says = '' } = said;
  const { text, write, failed, sending, edit, remove } = useOwnComment(record, said);
  return {
    says,
    text,
    onChange: write,
    onSave: (words: string) => void edit(words),
    onDelete: () => void remove(),
    sending,
    ...(failed !== undefined && { failed }),
  };
}
