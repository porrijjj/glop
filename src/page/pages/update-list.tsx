/** What can be updated, and the one button for all of it. */
import type { ReactElement, ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import {
  type Newer,
  type useNewGlopper,
  useUpdate,
  useUpdateAll,
  useUpdates,
  useUpdatingAll,
} from '#page/data/updates.ts';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { Failed } from '#page/pieces/notice.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import { canWork } from './extension-row.tsx';
import { Facts, WhatsNew } from './facts.tsx';
import { DOWNLOADING, GLOPPER, UpdateButton, UpdateGlopper, UPDATING, Waits } from './updates.tsx';

interface ListProps {
  glopper: ReturnType<typeof useNewGlopper>;
  extensions: readonly Newer[];
}

export function List({ glopper: { ready, coming, why, isWaiting }, extensions }: ListProps) {
  const going = useUpdates();
  const isRunning = useUpdatingAll();
  const isWorking = isRunning && !isWaiting; // extensions come first, so one that is still here then has failed
  const newest = ready ?? coming;
  const isAlone = extensions.length === (newest ? 0 : 1); // then the button says that it goes on
  return (
    <Entries>
      {newest && (
        <Row
          name="Glopper"
          version={newest.version}
          repo={GLOPPER}
          running={coming ? DOWNLOADING : isWorking && !isAlone ? UPDATING : undefined}
          failed={isRunning ? undefined : why}
          waits={<Waits />}
        />
      )}
      {extensions.map((one) => {
        const { isUpdating, failure } = going(one);
        const running = isUpdating || (isWorking && ready) ? UPDATING : undefined;
        return (
          <Row
            key={one.id}
            {...one}
            running={isAlone ? undefined : running}
            failed={running ? undefined : failure?.why}
          />
        );
      })}
    </Entries>
  );
}

/** The buttons under all of them: `retry`, and the one for all that can work. What is the only one is updated by itself. */
export function Foot({
  glopper: { ready, coming, isWaiting },
  extensions,
  project,
  retry,
}: ListProps & { project: ProjectId | undefined; retry: ReactElement | undefined }) {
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
  const canUpdate = restarts || able.length > 0;
  if (!canUpdate && !retry) return null;
  // Nothing else stands above the button, so it needs no name
  const isAlone = extensions.length === 1 && !coming;
  const isOnlyGlopper = restarts && extensions.length === 0;
  return (
    <div ref={button} className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-3 text-2">
      {restarts && !isOnlyGlopper && !isWaiting && <span className="text-1 text-soft">Glopper will restart</span>}
      {retry}
      {isOnlyGlopper && <UpdateGlopper />}
      {canUpdate && !isOnlyGlopper && (
        <UpdateButton
          going={isUpdating}
          onUpdate={() => (only ? update(only) : updateAll({ extensions: able, restarts }))}
        >
          {only ? (isAlone ? 'Update' : `Update ${only.name}`) : 'Update all'}
        </UpdateButton>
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
  /** What it waits for, if anything. */
  waits?: ReactNode;
}

const Row = ({ name, version, repo, running, failed, waits }: RowProps): ReactNode => (
  <Entry
    name={name}
    quiet={<Facts all={[`Version ${version}`, <WhatsNew key="new" repo={repo} />, running]} />}
    notice={failed === undefined ? waits : <Failed why={failed} />}
  />
);
