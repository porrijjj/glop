import { useState } from 'react';
import { type Asks, Button, Prompt, Checkbox } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

function Asking({ accept, ...asks }: { accept: string } & Asks) {
  const [isOpen, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{accept}</Button>
      {isOpen && <Prompt {...asks} accept={accept} onAccept={close} onClose={close} />}
    </>
  );
}

function Starting() {
  const [isOpen, setOpen] = useState(false);
  const [isUnasked, setUnasked] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Start</Button>
      {isOpen && (
        <Prompt
          title="Start Blender?"
          says="Opens maps/dock.blend"
          isDangerous={false}
          accept="Start"
          onAccept={close}
          onClose={close}
        >
          <Checkbox on={isUnasked} onChange={setUnasked}>
            Don’t ask again for Blender in this project
          </Checkbox>
        </Prompt>
      )}
    </>
  );
}

export default {
  name: 'Popup',
  about: 'Opens a record or file over the page, or asks before an action happens.',
  examples: [
    { name: 'Asks first', shows: <Asking accept="Delete" title="Delete this comment?" isDangerous /> },
    {
      name: 'Asks first (with details)',
      shows: (
        <Asking
          accept="Remove library"
          title="Remove Bakers?"
          says="Installed extensions won’t be removed."
          isDangerous
        />
      ),
    },
    {
      name: 'Asks first (nothing is lost)',
      shows: (
        <Asking
          accept="Create project"
          title="Not a Glopper project"
          says="Create a new project in C:/games/harbor?"
          isDangerous={false}
        />
      ),
    },
    { name: 'Asks first (with a choice)', shows: <Starting /> },
  ],
  rules: [
    'The button of a popup that asks names the action, such as Delete, never Yes or OK.',
    'Its buttons stand at the bottom right, with the main one last.',
    'Cancel, Escape, or a click outside closes it and changes nothing.',
    'Ask only when an action is risky, cannot be undone, or is easy to trigger by accident.',
    'A popup showing a record or file always uses the same header: Back, title, action buttons, and Close.',
  ],
} satisfies Part;
