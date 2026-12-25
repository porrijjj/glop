import { useId } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

function Facts() {
  const id = useId();
  const panel = useOpen();
  return (
    <span>
      <Button look="plain" icon="info" label="Event info" opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label="Event info" kind="dialog" {...panel}>
        <p className="p-2">App: Claude Code</p>
      </Panel>
    </span>
  );
}

export default [
  {
    name: 'Popover',
    about: 'What every menu stands in, and a few facts to read. Escape or a click beside it puts it away.',
    shown: <Facts />,
  },
] satisfies Topic[];
