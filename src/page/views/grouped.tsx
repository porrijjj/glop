/** Files side by side, in a group for each workflow progress, with those somebody still works on first. */
import type { ReactNode } from 'react';
import type { WorkflowId } from '#calls/shapes/ids.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
import { Tiles } from '#page/pieces/shelf.tsx';
import { Status } from '#page/pieces/status.tsx';
import { useOpened } from './folds.ts';
import { useSetupById } from './named.ts';

interface Tiled {
  id: string;
  /** How far it is. A file somebody still works on has none. */
  workflowProgress: WorkflowId | undefined;
  tile: ReactNode;
}

const WORKING = { id: undefined, name: 'Working', tone: 'blue' } as const;

export function Grouped({ place, all }: { place: string; all: readonly Tiled[] }) {
  const { setup } = useSetupById();
  const opened = useOpened(place);
  const groups = [WORKING, ...setup.workflowProgress].flatMap(({ id, name, ...look }) => {
    const own = all.filter(({ workflowProgress }) => workflowProgress === id);
    return own.length > 0 ? [{ id: String(id ?? 'working'), name, look, own }] : [];
  });
  return groups.map(({ id, name, look, own }, i) => {
    const fold = opened(id, true);
    return (
      <section key={id} aria-label={name}>
        <GroupHeading name={name} count={own.length} first={i === 0} {...fold}>
          <Status name={name} {...look} size="around" />
        </GroupHeading>
        {fold.open && (
          <div className="pb-5">
            <Tiles>{own.map(({ tile }) => tile)}</Tiles>
          </div>
        )}
      </section>
    );
  });
}
