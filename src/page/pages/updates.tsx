/** What updates Glopper or an extension, the same wherever it stands. Only a click ever does. */
import type { ReactNode } from 'react';
import type { Newer, useDoing } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Notice } from '#page/pieces/notice.tsx';
import { WebLink } from '#page/pieces/web-link.tsx';

const GLOPPER = 'https://github.com/porrijjj/glopper';
/** Closes Glopper, updates it and opens it again where it was. */
export const UpdateGlopper = () => (
  <Update repo={GLOPPER}>
    <Button look="main" onClick={() => window.glopper?.restartToUpdate()}>
      Restart to update
    </Button>
  </Update>
);

interface Props {
  newer: Newer;
  doing: ReturnType<typeof useDoing>;
}

export const UpdateExtension = ({ newer: { id, repo }, doing: { update, isUpdating, isBusy } }: Props) => (
  <Update repo={repo}>
    <Button look="main" off={isBusy} onClick={update(id)}>
      {isUpdating ? 'Updating…' : 'Update'}
    </Button>
  </Update>
);

/** The same wherever something can be updated. */
const Update = ({ repo, children }: { repo: string; children: ReactNode }) => (
  <span className="flex flex-none items-center gap-3">
    <WebLink href={`${repo}/releases`}>What’s new</WebLink>
    {children}
  </span>
);

export const Failed = ({ why }: { why: string | undefined }) => why !== undefined && <Notice tone="red">{why}</Notice>;
