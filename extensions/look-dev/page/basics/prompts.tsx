import { useState } from 'react';
import { type Asks, Button, Prompt } from '#page/for-pieces.ts';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

function Asking({ accept, asks }: { accept: string; asks: Asks }) {
  const [isOpen, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <span>
      <Button onClick={() => setOpen(true)}>{accept}</Button>
      {isOpen && <Prompt {...asks} accept={accept} onAccept={close} onClose={close} />}
    </span>
  );
}

const LIBRARY = { title: 'Remove Bakers?', says: 'Installed extensions won’t be removed.', isDangerous: true };
const COMMENT = { title: 'Delete this comment?', isDangerous: true };
const PROJECT = {
  title: 'Not a Glopper project',
  says: 'Create a new project in C:/games/harbor?',
  isDangerous: false,
};

export default function Prompts() {
  return (
    <Topic
      name="Prompt"
      about="Asks for confirmation in the middle of the window, on top of anything that is open. Use a red button for destructive or risky actions, such as removing or deleting something, and blue otherwise."
    >
      <Example
        name="Confirmation"
        about="The button on the right repeats the name of the action. Cancel, Escape, or a click outside closes the prompt and changes nothing."
      >
        <Named
          rows={[
            ['With details', <Asking key="library" accept="Remove library" asks={LIBRARY} />],
            ['Title only', <Asking key="comment" accept="Delete" asks={COMMENT} />],
            ['Plain confirmation', <Asking key="project" accept="Create project" asks={PROJECT} />],
          ]}
        />
      </Example>
    </Topic>
  );
}
