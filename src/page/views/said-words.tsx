/** What somebody said in a comment or a reply. You can change your own there, with the same words you have started. */
import type { Reply } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useDeleting } from '#page/data/clicks.ts';
import { useCommentLink, useIsYours, useOnPage, useOwnComment } from '#page/data/comments.ts';
import { CommentWords, type CommentWordsProps } from '#page/pieces/comment-words.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import { calledIn, type Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { useReactions } from './reactions.tsx';
import { ByWhom, moreAbout } from './who.tsx';

type Facts = NonNullable<CommentWordsProps['line']['facts']>;

interface Props {
  shown: Shown;
  record: RecordId;
  said: Reply;
  /** What it is about, before when it was written. */
  facts?: Facts;
}

type ReplyProps = Props & Pick<CommentWordsProps, 'question' | 'onReply' | 'chosen'>;

export function ReplyWords({ question, onReply, chosen, ...props }: ReplyProps) {
  const { resolved } = props.said;
  const words = useWords('reply', props);
  return (
    <CommentWords
      kind="reply"
      {...words}
      chosen={chosen}
      onReply={words.reactions && onReply}
      {...(resolved !== undefined && { did: DID[`${resolved}`] })}
      question={question}
    />
  );
}
const DID = { true: 'resolved this', false: 'reopened this' };

/** What the piece for it gets. */
export function useWords(
  kind: CommentWordsProps['kind'],
  { shown, record, said, facts = NONE }: Props,
): Omit<CommentWordsProps, 'kind' | 'question' | 'onReply' | 'chosen'> {
  const { deleted, remove } = useDeleting(calledIn(shown, record), said, kind);
  const { id, who, at, edited } = said;
  useOnPage(id);
  const { text, files }: Partial<Reply> = deleted ? {} : said;
  const own = { ...useOwn(record, said), onDelete: remove };
  const link = useCommentLink(record, shown.names[record]?.name, said);
  const reactions = useReactions(shown, record, said);
  // Whoever resolves or reopens a comment without a word has written nothing
  const isWritten = (text ?? files) !== undefined;
  // What is deleted may still be in the middle of a change
  const isYours = useIsYours()(said) && (deleted || isWritten);
  return {
    ...(who && { who: <ByWhom shown={shown} who={who} /> }),
    ...(text !== undefined && { text: <Markdown text={text} wide /> }),
    ...(files && { files: <Files files={files} /> }),
    line: { facts, at, ...(edited && { edited }), ...(who && moreAbout(shown, who)) },
    deleted,
    ...(isYours && { own }),
    ...(isWritten && { reactions, link }),
  };
}
const NONE: Facts = [];

function useOwn(record: RecordId, said: Reply) {
  const { text: says = '' } = said;
  const { text, write, failed, sending, edit } = useOwnComment(record, said);
  return {
    says,
    text,
    onChange: write,
    onSave: edit,
    sending,
    ...(failed !== undefined && { failed }),
  };
}
