import { useState } from 'react';
import { CommentWords, InSectionContext, NewComment, Timeline } from '#page/for-pieces.ts';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { LANTERN_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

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

const Left = () => (
  <Example
    name="Edited and deleted"
    about="Edited comments show an Edited label; deleted comments leave a placeholder so replies keep their context."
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
);

export default function Activity() {
  return (
    <Topic
      name="Activity and comments"
      about="Reverse-chronological log for one record. Written events lead with their author, while status and field changes appear as compact single lines."
    >
      <Example
        name="Activity"
        about="Each dot reflects the status at that moment. Reviews include a collapsible list of the results seen by the reviewer."
        wide
      >
        <InSectionContext value>
          <Timeline list={LANTERN_LOG} place="look-dev/activity" ofOne />
        </InSectionContext>
      </Example>
      <Example
        name="Comments"
        about="Shared comment thread used in Activity and the file viewer, with replies nested below and the new-comment box at the top."
      >
        <div className="talk">
          <Write />
          {said && <Remark said={said} about="lantern-front.webp" />}
          {resolved && <Remark said={resolved} about={undefined} />}
        </div>
      </Example>
      <Left />
    </Topic>
  );
}
