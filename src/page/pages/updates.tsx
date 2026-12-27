/** What updates Glopper or an extension, the same wherever it stands. Only a click ever does. */
import type { Newer, useDoing } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Notice } from '#page/pieces/notice.tsx';

export const GLOPPER = 'https://github.com/porrijjj/glopper';
/** Closes Glopper, updates it and opens it again where it was. */
export const UpdateGlopper = () => (
  <Button look="main" onClick={() => window.glopper?.restartToUpdate()}>
    Restart to update
  </Button>
);

interface Props {
  newer: Newer;
  doing: ReturnType<typeof useDoing>;
}

export const UpdateExtension = ({ newer: { id }, doing: { update, isUpdating, isBusy } }: Props) => (
  <Button look="main" off={isBusy} onClick={update(id)}>
    {isUpdating ? 'Updating…' : 'Update'}
  </Button>
);

export const Failed = ({ why }: { why: string | undefined }) => why !== undefined && <Notice tone="red">{why}</Notice>;
