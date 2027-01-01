import { ByWhom, CommentWords, useShown } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';

const [open, resolved, earlier] = saidOf(FILES.lantern, [
  {
    who: 'theo',
    text: 'The hook still reads **thin** from the pier.',
    reply: { who: 'maker', text: 'Made it 4 mm thicker.' },
  },
  {
    who: 'iris',
    text: 'The cap can stay as it is.',
    resolved: true,
    reply: { who: 'theo', text: 'Agreed.', resolves: true },
  },
  { who: 'theo', text: 'The glass still touches the ring.' },
]);
const REACTED = [{ '👀': ['maker'], '👍': ['iris', 'maker'] }, { '✅': ['theo'] }];

const By = ({ user }: { user: string }) => (
  <ByWhom shown={useShown()(names)} who={{ user: recordOf(user).id, info: {} }} />
);

const Deleted = () => (
  <div>
    <CommentWords kind="comment" line={{ at: '2026-03-12T21:00:00Z' }} deleted />
    <CommentWords
      kind="reply"
      who={<By user="maker" />}
      text="Then I keep the old cap."
      line={{ at: '2026-03-12T21:10:00Z' }}
    />
  </div>
);

export default {
  name: 'Comment',
  about: 'What someone wrote on a record or file, with its replies.',
  examples: [
    {
      name: 'With replies and reactions',
      size: 'half',
      shows: open && <Remark said={open} about="lantern-front.webp" reacted={REACTED} />,
    },
    { name: 'Resolved', size: 'half', shows: resolved && <Remark said={resolved} about={undefined} /> },
    {
      name: 'Edited',
      size: 'half',
      shows: (
        <CommentWords
          kind="comment"
          who={<By user="theo" />}
          text="The hook holds now."
          line={{ at: '2026-03-12T21:30:00Z', edited: true }}
        />
      ),
    },
    { name: 'Deleted', size: 'half', shows: <Deleted /> },
    { name: 'On an earlier file', size: 'half', shows: earlier && <Remark said={earlier} about="Previous file" /> },
  ],
  rules: [
    'Looks the same in Activity and beside its file.',
    'Actions appear over its corner when you point at it, without shifting anything.',
    'A deleted comment leaves a line so its replies still make sense.',
    'A comment never changes a status.',
  ],
} satisfies Part;
