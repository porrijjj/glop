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
    about:
      'Blue highlights the primary action (one per form or toolbar) and active toggle buttons. All other buttons stay neutral.',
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
          ['Borderless icon button', <Button key="bare" look="plain" icon="close" label="Close" />],
          [
            'External link icon button',
            <ButtonLink key="out" icon="open" label="Open link" href="https://example.com" />,
          ],
          [
            'Download icon button',
            <ButtonLink key="save" icon="download" label="Download" href="picture.png" download />,
          ],
          [
            'Compact and icon-only sizes',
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
            'Disabled button',
            <Button key="off" off>
              Reply
            </Button>,
          ],
        ]}
      />
    ),
  },
] satisfies Topic[];
