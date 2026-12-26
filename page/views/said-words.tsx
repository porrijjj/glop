/** What somebody said in a comment or a reply. You can change your own there, with the same words you have started. */
import type { Reply } from '#calls/shapes/activity.ts';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useIsYours, useOwnComment } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { CommentWords } from '#page/pieces/comment-words.tsx';
import type { Fact } from '#page/pieces/facts.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import type { Shown } from './facts.tsx';
import { Files } from './files.tsx';
import { ByWhom, moreAbout } from './who.tsx';

interface Props {
  shown: Shown;
  record: RecordId;
  kind: 'comment' | 'reply';
  said: Reply;
  /** What it is about, before when it was written. */
  facts?: readonly Fact[];
}

export function SaidWords({ shown, record, kind, said, facts = NONE }: Props) {
  const { who, text, files, at, edited, deleted } = said;
  // Whoever resolves or reopens a comment without a word has written nothing
  const did = kind === 'reply' && said.resolved !== undefined ? DID[`${said.resolved}`] : undefined;
  const own = useOwn(record, said);
  const isYours = useIsYours()(said) && (text ?? files) !== undefined;
  return (
    <CommentWords
      kind={kind}
      {...(who && { who: <ByWhom shown={shown} who={who} /> })}
      {...(did !== undefined && { did })}
      {...(text !== undefined && { text: <Markdown text={text} wide /> })}
      {...(files && { files: <Files files={files} /> })}
      line={{ facts, at, ...(edited && { edited }), ...(who && moreAbout(shown, who)) }}
      deleted={deleted === true && did === undefined}
      {...(isYours && { own })}
    />
  );
}
const NONE: readonly Fact[] = [];
const DID = { true: 'resolved this', false: 'reopened this' };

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
