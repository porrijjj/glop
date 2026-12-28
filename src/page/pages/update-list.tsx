/** What can be updated, and the one button for all of it. */
import type { ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import {
  type Newer,
  type useNewGlopper,
  useUpdate,
  useUpdateAll,
  useUpdates,
  useUpdatingAll,
} from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import { canWork } from './extension-row.tsx';
import { Facts, WhatsNew } from './facts.tsx';
import { DOWNLOADING, Failed, GLOPPER, UpdateGlopper, UPDATING } from './updates.tsx';

interface ListProps {
  glopper: ReturnType<typeof useNewGlopper>;
  extensions: readonly Newer[];
}

export function List({ glopper: { ready, coming }, extensions }: ListProps) {
  const going = useUpdates();
  const isRunning = useUpdatingAll();
  const newest = ready ?? coming;
  return (
    <Entries>
      {newest && (
        <Row
          name="Glopper"
          version={newest.version}
          repo={GLOPPER}
          running={coming ? DOWNLOADING : isRunning ? UPDATING : undefined}
          failed={newest.why}
        />
      )}
      {extensions.map((one) => {
        const { isUpdating, failure } = going(one);
        const running = isUpdating || (isRunning && ready) ? UPDATING : undefined;
        return <Row key={one.id} {...one} running={running} failed={failure?.why} />;
      })}
    </Entries>
  );
}

/** The one button under all of them, for all that can work. What is the only one is updated by itself. */
export function Foot({
  glopper: { ready, coming },
  extensions,
  project,
}: ListProps & { project: ProjectId | undefined }) {
  const going = useUpdates();
  const isRunning = useUpdatingAll();
  const update = useUpdate(project);
  const updateAll = useUpdateAll(project);
  const restarts = ready !== undefined;
  // What failed is tried again after the restart, since it can need the new Glopper
  const able = restarts ? extensions : extensions.filter((one) => canWork(going(one).failure, 'update'));
  const [first] = able.length === 1 ? able : [];
  const only = restarts ? undefined : first;
  const isUpdating = (first && going(first).isUpdating) === true || isRunning;
  const button = useRefocus<HTMLDivElement>(isUpdating);
  if (!restarts && able.length === 0) return null;
  // Nothing else stands above the button, so it needs no name
  const isAlone = extensions.length === 1 && !coming;
  return (
    <div ref={button} className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-3 text-2">
      {restarts && extensions.length === 0 ? (
        <UpdateGlopper />
      ) : (
        <>
          {restarts && <span className="text-1 text-soft">Glopper will restart</span>}
          <Button
            look="main"
            off={isUpdating}
            onClick={() => (only ? update(only) : updateAll({ extensions: able, restarts }))}
          >
            {isUpdating ? UPDATING : only ? (isAlone ? 'Update' : `Update ${only.name}`) : 'Update all'}
          </Button>
        </>
      )}
    </div>
  );
}

interface RowProps {
  name: string;
  version: string;
  repo: string;
  /** What happens with it right now. */
  running: string | undefined;
  failed: string | undefined;
}

const Row = ({ name, version, repo, running, failed }: RowProps): ReactNode => (
  <Entry
    name={name}
    quiet={<Facts all={[`Version ${version}`, <WhatsNew key="new" repo={repo} />, running]} />}
    notice={<Failed why={running === undefined ? failed : undefined} />}
  />
);
