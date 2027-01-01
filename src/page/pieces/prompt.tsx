/** Asks one question before something is done, in the middle of the window and over whatever is open. Anything can use it. */
import { useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Button } from './button.tsx';
import { OverPage } from './over-page.tsx';

export interface Asks {
  question: string;
  /** What else to know before answering. */
  says?: string;
}

interface Props extends Asks {
  /** The words of the button that does it. */
  accept: string;
  onAccept: () => void;
  /** Told after either answer. Until then it is there, so whoever shows it takes it away. */
  onClose: () => void;
}

export function Prompt({ question, says, accept, onAccept, onClose }: Props) {
  const id = useId();
  const words = useRef<HTMLDivElement>(null);
  // Not on a button, or holding Enter would answer it too
  useLayoutEffect(() => words.current?.focus(), []);
  return (
    <OverPage
      role="alertdialog"
      title={id}
      says={says === undefined ? undefined : `${id}says`}
      size="popup-prompt"
      onClose={onClose}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it only keeps the keys from what is under it */}
      <div ref={words} tabIndex={-1} onKeyDown={keep} className="grid gap-2 p-side outline-none">
        <h2 id={id} className="text-4 font-3 tracking-snug wrap-anywhere">
          {question}
        </h2>
        {says !== undefined && (
          <p id={`${id}says`} className="wrap-anywhere text-soft">
            {says}
          </p>
        )}
        <span className="mt-3 flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            look="main"
            onClick={() => {
              onClose();
              onAccept();
            }}
          >
            {accept}
          </Button>
        </span>
      </div>
    </OverPage>
  );
}

/** Such as the arrows, which go from file to file under it. Escape closes it. */
function keep(event: KeyboardEvent) {
  if (event.key !== 'Escape') event.stopPropagation();
}
