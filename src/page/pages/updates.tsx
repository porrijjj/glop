/** What updates Glopper and extensions, the same wherever it stands. Only a click ever does. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useUpdate, useUpdatingAll } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Notice } from '#page/pieces/notice.tsx';

export const GLOPPER = 'https://github.com/porrijjj/glopper';
export const UPDATING = 'Updating…';

/** Closes Glopper, updates it and opens it again where it was. */
export const UpdateGlopper = () => (
  <Button look="main" off={useUpdatingAll()} onClick={() => void window.glopper?.restartToUpdate()}>
    Restart to update
  </Button>
);

interface Props {
  id: string;
  project: ProjectId | undefined;
  /** What it says besides, where nothing beside it names the version. */
  to?: string;
  off?: boolean;
}

export function UpdateExtension({ id, project, to, off = false }: Props) {
  const { update, isUpdating, isBusy } = useUpdate(id, project);
  return (
    <Button look="main" off={off || isBusy} onClick={update}>
      {isUpdating ? UPDATING : to === undefined ? 'Update' : `Update to ${to}`}
    </Button>
  );
}

export const Failed = ({ why }: { why: string | undefined }) => why !== undefined && <Notice tone="red">{why}</Notice>;
