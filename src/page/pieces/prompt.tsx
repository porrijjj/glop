/** Asks before something is done, in the middle of the window and over whatever is open. Anything can use it. */
import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactElement } from 'react';
import { Button } from './button.tsx';
import { Failed } from './notice.tsx';
import { OverPage } from './over-page.tsx';
import { type Does, useGoing } from './press.tsx';

export interface Asks {
  title: string;
  /** What else to know before answering. */
  says?: string;
  /** Whether it takes something away, so its button is red. */
  isDangerous: boolean;
}

interface Props extends Asks {
  /** The words of the button that does it. */
  accept: string;
  /** Whoever shows it takes it away then, or once that is done. Until then its button says that it waits. */
  onAccept: Does;
  /** Why it didn't work, so somebody can try it again. */
  failed?: string | undefined;
  /** Nothing is to be done. */
  onClose: () => void;
  /** What somebody can do before they answer. */
  first?: { readonly name: string; readonly does: Does };
  /** What else somebody can choose with the answer. */
  children?: ReactElement | undefined;
}

export function Prompt({ title, says, isDangerous, accept, onAccept, failed, onClose, first, children }: Props) {
  const id = useId();
  const words = useRef<HTMLDivElement>(null);
  // Not on a button, or holding Enter would answer it too
  useLayoutEffect(() => words.current?.focus(), []);
  useLayoutEffect(pressedOnce, []);
  // Once it is on its way, nobody can take it back
  const { isGoing, follow } = useGoing();
  const close = () => {
    if (!isGoing) onClose();
  };
  return (
    <OverPage
      role="alertdialog"
      title={id}
      says={says === undefined ? undefined : `${id}says`}
      size="popup-prompt"
      onClose={close}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it only keeps the keys from what is under it */}
      <div ref={words} tabIndex={-1} onKeyDown={keep} className="grid gap-2 p-side outline-none">
        <h2 id={id} className="text-4 font-3 tracking-snug wrap-anywhere">
          {title}
        </h2>
        {says !== undefined && (
          <p id={`${id}says`} className="wrap-anywhere text-soft">
            {says}
          </p>
        )}
        {children && <div className="mt-2">{children}</div>}
        <Failed why={failed} />
        <span className="mt-3 flex flex-wrap justify-end gap-2">
          {first && (
            <Button off={isGoing} onClick={() => follow(first.does())}>
              {first.name}
            </Button>
          )}
          <Button off={isGoing} onClick={close}>
            Cancel
          </Button>
          <Button look={isDangerous ? 'danger' : 'main'} going={isGoing} onClick={() => follow(onAccept())}>
            {accept}
          </Button>
        </span>
      </div>
    </OverPage>
  );
}

const ignoreHeld = (event: globalThis.KeyboardEvent) => {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
};
/** Whoever answers with Enter can still hold it once this is gone, and would press the button that gets the focus back. */
function pressedOnce() {
  addEventListener('keydown', ignoreHeld, true);
  return () => addEventListener('keyup', () => removeEventListener('keydown', ignoreHeld, true), { once: true });
}

/** Such as the arrows, which go from file to file under it. Escape closes it. */
function keep(event: KeyboardEvent) {
  if (event.key !== 'Escape') event.stopPropagation();
}
