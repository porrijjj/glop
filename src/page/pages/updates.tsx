/** What updates Glopper and extensions, the same wherever it stands. Only a click ever does. */
import { useUpdateAll, useUpdatingAll } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Notice } from '#page/pieces/notice.tsx';

export const GLOPPER = 'https://github.com/porrijjj/glopper';
export const UPDATING = 'Updating…';
export const DOWNLOADING = 'Downloading…';

/** Closes Glopper, updates it and opens it again where it was. */
export function UpdateGlopper() {
  const isRunning = useUpdatingAll();
  const updateAll = useUpdateAll();
  return (
    <Button look="main" off={isRunning} onClick={() => updateAll({ extensions: [], restarts: true })}>
      {isRunning ? UPDATING : 'Restart to update'}
    </Button>
  );
}

/** `isAll` is whether that is known of Glopper too. */
export const AllUpdated = ({ isAll }: { isAll: boolean }) => (
  <Notice tone="green">{isAll ? 'All up to date.' : 'All extensions are up to date.'}</Notice>
);

export const Failed = ({ why }: { why: string | undefined }) => why !== undefined && <Notice tone="red">{why}</Notice>;
