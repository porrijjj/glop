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

const REACTED = [{ '👀': ['maker'], '👍': ['iris', 'maker'] }, { '✅': ['theo'] }];

const ASKS = { options: { '👍 Looks good': ['theo'], 'Even thicker': [] }, missing: ['maker'] };
const asked = saidOf(FILES.lantern, [
  {
    who: 'theo',
    text: 'Is the hook thick enough now?',
    reply: { who: 'maker', text: 'I can still add 1 mm.' },
  },
  { who: 'theo', text: 'Should the hook be brass too?', resolved: true },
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
      about="All events on a record, newest first. Comments and reviews lead with who wrote them; other events appear as single lines."
    >
      <Example
        name="Activity"
        about="Each dot shows the status at that time. Reviews also include the validation results the reviewer saw; expand Results to read them."
        wide
      >
        <InSectionContext value>
          <Timeline list={LOG} place="look-dev/activity" ofOne />
        </InSectionContext>
      </Example>
      <Example
        name="Comments"
        about="Identical in Activity and beside a file: the comment box at the top, followed by comments and replies. The first comment is open; the second is resolved. Hover over a comment to see its actions, and over a reaction to see who chose it."
      >
        <div className="talk">
          <Write />
          {said && <Remark said={said} about="lantern-front.webp" reacted={REACTED} />}
          {resolved && <Remark said={resolved} about={undefined} />}
        </div>
      </Example>
      <Example
        name="Questions"
        about="Each option shows who chose it, and the last box lists anyone who has not answered. Click an option to choose it, Other… to answer in your own words, or your choice again to remove it; options are disabled once the question is closed. Hover to see all names."
      >
        <div className="talk">
          {asked.map((one) => (
            <Remark key={one.id} said={one} about={undefined} asks={ASKS} />
          ))}
        </div>
      </Example>
      <Example
        name="Edited and deleted"
        about="Edited comments show “Edited” after the date. Deleted comments leave a placeholder so replies keep their context."
      >
        <Left />
      </Example>
    </Topic>
  );
}
