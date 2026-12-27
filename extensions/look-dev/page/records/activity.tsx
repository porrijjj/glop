import { useState } from 'react';
import { CommentWords, EventLine, InSectionContext, NewComment, Timeline } from '#page/for-pieces.ts';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { LANTERN_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

const [said, resolved] = saidOf(FILES.lantern, [
  {
    who: 'theo',
    text: 'The hook still reads **thin** from the pier.',
    reply: { who: 'maker', text: 'Made it 4 mm thicker.' },
  },
  { who: 'iris', text: 'The cap can stay as it is.', resolved: true },
]);

function Write() {
  const [text, setText] = useState('');
  return <NewComment label="Write a comment" text={text} onChange={setText} onSend={() => setText('')} />;
}

const Small = () => (
  <>
    <Example
      name="Changed or deleted"
      about="A deleted comment leaves its place, so the replies to it still make sense."
    >
      <div className="talk">
        <CommentWords
          kind="comment"
          who="Theo"
          text="The hook holds now."
          line={{ at: '2026-03-11T21:30:00Z', edited: true }}
        />
        <CommentWords kind="comment" line={{ at: '2026-03-11T21:00:00Z' }} deleted />
      </div>
    </Example>
    <Example
      name="Small facts"
      about="The line under what happened. The button at its end opens what else is known, such as the app an agent ran in."
    >
      <Named
        rows={[
          ['Only when', <EventLine key="when" at="2026-03-16T15:00:00Z" />],
          [
            'With everything',
            <EventLine
              key="all"
              facts={[{ id: 'says', value: 'lantern-front.png' }]}
              at="2026-03-16T15:00:00Z"
              note="Sent by Workbench 4"
              info={[{ id: 'agent-harness', name: 'Agent harness', value: 'Workbench 4' }]}
            />,
          ],
        ]}
      />
    </Example>
  </>
);

export default function Activity() {
  return (
    <Topic
      name="What happened"
      about="Everything about one record, the newest first. Whatever somebody wrote leads with who it was, and anything else is one quiet line."
    >
      <Example
        name="Activity"
        about="The dot has the color of the status at that time. A review holds the results its reviewer saw, closed at first."
        wide
      >
        <InSectionContext value>
          <Timeline list={LANTERN_LOG} place="look-dev/activity" ofOne />
        </InSectionContext>
      </Example>
      <Example
        name="Comments"
        about="The same here and beside a file, with replies under it. The box for a new one stands above all others."
      >
        <div className="talk">
          <Write />
          {said && <Remark said={said} about="lantern-front.png" />}
          {resolved && <Remark said={resolved} about={undefined} />}
        </div>
      </Example>
      <Small />
    </Topic>
  );
}
