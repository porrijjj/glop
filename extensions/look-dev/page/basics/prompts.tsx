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

const LIBRARY = { question: 'Remove Bakers?', says: 'Installed extensions won’t be removed.' };
const COMMENT = { question: 'Delete this comment?' };

export default function Prompts() {
  return (
    <Topic
      name="Prompt"
      about="Asks for confirmation in the middle of the window, on top of anything that is open. Use it before something is removed or deleted."
    >
      <Example
        name="Confirmation"
        about="The button on the right repeats the name of the action. Cancel, Escape, or a click outside closes the prompt and changes nothing."
      >
        <Named
          rows={[
            ['With an explanation', <Asking key="library" accept="Remove library" asks={LIBRARY} />],
            ['Question only', <Asking key="comment" accept="Delete" asks={COMMENT} />],
          ]}
        />
      </Example>
    </Topic>
  );
}
