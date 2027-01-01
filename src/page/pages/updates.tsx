/** What updates Glopper and extensions, the same wherever it stands. Only a click ever does. */
import type { ReactNode } from 'react';
import { stopWaiting, useNewGlopper, useUpdateAll, useUpdatingAll } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Notice } from '#page/pieces/notice.tsx';

export const GLOPPER = 'https://github.com/porrijjj/glopper';
export const UPDATING = 'Updating…';
export const DOWNLOADING = 'Downloading…';

interface Props {
  going: boolean;
  onUpdate: () => void;
  children: ReactNode;
}

/** The button that updates. While Glopper waits for commands the same one cancels that, so it keeps the focus. */
export function UpdateButton({ going, onUpdate, children }: Props) {
  const { isWaiting } = useNewGlopper();
  if (isWaiting)
    return (
      <Button look="main" turning onClick={stopWaiting}>
        Cancel update
      </Button>
    );
  return (
    <Button look="main" going={going} onClick={onUpdate}>
      {children}
    </Button>
  );
}

/** Closes Glopper, updates it and opens it again where it was. */
export function UpdateGlopper() {
  const isRunning = useUpdatingAll();
  const updateAll = useUpdateAll();
  return (
    <UpdateButton going={isRunning} onUpdate={() => updateAll({ extensions: [], restarts: true })}>
      Restart to update
    </UpdateButton>
  );
}

/** Why Glopper is still open after that. Nothing while it doesn't wait. */
export function Waits() {
  const { isWaiting } = useNewGlopper();
  if (!isWaiting) return null;
  return (
    <output className="text-2">
      <Notice tone="plain">
        Waiting for running commands to finish. Glopper will restart to update automatically.
      </Notice>
    </output>
  );
}
