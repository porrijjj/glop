import { useState } from 'react';
import { Button, ButtonLink } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

function Toggle({ start }: { start: boolean }) {
  const [on, setOn] = useState(start);
  return (
    <Button look="plain" icon="comment" on={on} onClick={() => setOn(!on)}>
      2
    </Button>
  );
}

export default [
  {
    name: 'Buttons',
    about: 'Blue marks the primary action, one per form or toolbar, and what is turned on. All others stay neutral.',
    shown: (
      <Named
        rows={[
          [
            'Primary action',
            <Button key="main" look="main">
              Add comment
            </Button>,
          ],
          ['Secondary action', <Button key="usual">Reply</Button>],
          [
            'Dismiss action',
            <Button key="plain" look="plain">
              Cancel
            </Button>,
          ],
          [
            'Inline link action',
            <Button key="link" look="link">
              Reply
            </Button>,
          ],
          [
            'Toggle button, off and on',
            <span key="toggle" className="side-by-side">
              <Toggle start={false} />
              <Toggle start />
            </span>,
          ],
          ['Icon button', <Button key="icon" icon="refresh" label="Refresh" />],
          ['Icon button without an edge', <Button key="bare" look="plain" icon="close" label="Close" />],
          ['The same as a link out of glop', <ButtonLink key="out" icon="open" label="Open file" href="picture.png" />],
          [
            'With little room, and with the least',
            <span key="room" className="side-by-side">
              <Button icon="filter" label="Filter (2 active)" room="tight">
                2
              </Button>
              <Button icon="filter" label="Filter (2 active)" room="tightest">
                2
              </Button>
              <Button icon="reset" label="Reset filters" room="tightest" />
            </span>,
          ],
          [
            'Button with nothing to do now',
            <Button key="off" off>
              Reply
            </Button>,
          ],
        ]}
      />
    ),
  },
] satisfies Topic[];
