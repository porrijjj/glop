import { useId } from 'react';
import { Button, Panel, useOpen } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

function Facts() {
  const id = useId();
  const panel = useOpen();
  return (
    <span>
      <Button look="plain" icon="info" label="Event info" opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label="Event info" kind="dialog" {...panel}>
        <p className="panel-says">Agent harness: Claude Code</p>
      </Panel>
    </span>
  );
}

export default [
  {
    name: 'Popover',
    about: 'Floating container for menus and compact details. Press Escape or click outside to close.',
    shown: <Facts />,
  },
] satisfies Topic[];
