/** What somebody said in a comment or a reply. You can change your own there, with the same words you have started. */
import type { Reply } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useIsYours, useOwnComment } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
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

export function ReplyWords(props: Props) {
  const { resolved } = props.said;
  const words = useWords(props);
  if (resolved === undefined) return <CommentWords kind="reply" {...words} />;
  // What it did stays, also without its words
  return <CommentWords kind="reply" {...words} did={DID[`${resolved}`]} deleted={false} />;
}
const DID = { true: 'resolved this', false: 'reopened this' };

/** What the piece for it gets. */
export function useWords({ shown, record, said, facts = NONE }: Props): Omit<CommentWordsProps, 'kind'> {
  const { who, text, files, at, edited, deleted = false } = said;
  const own = useOwn(record, said);
  // Whoever resolves or reopens a comment without a word has written nothing
  const isYours = useIsYours()(said) && (text ?? files) !== undefined;
  return {
    ...(who && { who: <ByWhom shown={shown} who={who} /> }),
    ...(text !== undefined && { text: <Markdown text={text} wide /> }),
    ...(files && { files: <Files files={files} /> }),
    line: { facts, at, ...(edited && { edited }), ...(who && moreAbout(shown, who)) },
    deleted,
    ...(isYours && { own }),
  };
}
const NONE: readonly Fact[] = [];

function useOwn(record: RecordId, { id, text: says = '' }: Reply) {
  const place = `edit/${id}`;
  const [text, write] = useMemory(memory.text, place);
  const { failed, sending, edit, remove } = useOwnComment(record, id, place);
  const save = async (words: string) => {
    if (await edit(words)) write();
  };
  return {
    says,
    text,
    onChange: write,
    onSave: (words: string) => void save(words),
    onDelete: () => void remove(),
    sending,
    ...(failed !== undefined && { failed }),
  };
}
