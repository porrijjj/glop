import { useState } from 'react';
import { ByWhom, CommentWords, InSectionContext, NewComment, Timeline, useShown } from '#page/for-pieces.ts';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { logFor } from '#extensions/look-dev/page/sample/events.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const LOG = logFor(recordOf('lantern'));
const [said, resolved] = saidOf(FILES.lantern, [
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
]);

function Write() {
  const [text, setText] = useState('');
  return <NewComment label="Write a comment" text={text} onChange={setText} onSend={() => setText('')} />;
}

function Left() {
  const shown = useShown()(names);
  const by = (user: string) => <ByWhom shown={shown} who={{ user: recordOf(user).id, info: {} }} />;
  return (
    <div className="talk">
      <CommentWords
        kind="comment"
        who={by('theo')}
        text="The hook holds now."
        line={{ at: '2026-03-12T21:30:00Z', edited: true }}
      />
      <div>
        <CommentWords kind="comment" line={{ at: '2026-03-12T21:00:00Z' }} deleted />
        <CommentWords
          kind="reply"
          who={by('maker')}
          text="Then I’ll keep the old rivets."
          line={{ at: '2026-03-12T21:10:00Z' }}
        />
      </div>
    </div>
  );
}

export default function Activity() {
  return (
    <Topic
      name="Activity and comments"
      about="Everything that happened to a record, newest first. What somebody wrote starts with who it was, and everything else is one short line."
    >
      <Example
        name="Activity"
        about="Each dot has the color of the status at that moment. A review also has the results its reviewer saw. Open Results to read them."
        wide
      >
        <InSectionContext value>
          <Timeline list={LOG} place="look-dev/activity" ofOne />
        </InSectionContext>
      </Example>
      <Example
        name="Comments"
        about="The same in Activity and beside a file: the box for a new comment, then each comment with its replies. The first one is open, and the second one is resolved."
      >
        <div className="talk">
          <Write />
          {said && <Remark said={said} about="lantern-front.webp" />}
          {resolved && <Remark said={resolved} about={undefined} />}
        </div>
      </Example>
      <Example
        name="Edited and deleted"
        about="An edited comment says so after its date. A deleted one leaves a line, so its replies still make sense."
      >
        <Left />
      </Example>
    </Topic>
  );
}
