/** What updates Glopper and extensions, the same wherever it stands. Only a click ever does. */
import { stopWaiting, useNewGlopper, useUpdateAll, useUpdatingAll } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Notice } from '#page/pieces/notice.tsx';
import { handsFocusTo } from '#page/pieces/refocus.ts';

export const GLOPPER = 'https://github.com/porrijjj/glopper';
export const UPDATING = 'Updating…';
export const DOWNLOADING = 'Downloading…';

/** Closes Glopper, updates it and opens it again where it was. */
export function UpdateGlopper() {
  const isRunning = useUpdatingAll();
  const updateAll = useUpdateAll();
  return (
    <Button look="main" going={isRunning} onClick={() => updateAll({ extensions: [], restarts: true })}>
      Restart to update
    </Button>
  );
}

const toUpdate = handsFocusTo((around) => around.closest('li')?.querySelector('button'));

/** Why Glopper is still open after that, and the way to leave it so. Nothing while it doesn't wait. */
export function Waits() {
  const { isWaiting } = useNewGlopper();
  if (!isWaiting) return null;
  return (
    <div ref={toUpdate} className="flex items-center gap-2 text-2">
      <output className="min-w-0 flex-1">
        <Notice tone="plain">
          Waiting for running commands to finish. Glopper will restart to update automatically.
        </Notice>
      </output>
      <Button onClick={stopWaiting}>Stop waiting</Button>
    </div>
  );
}
