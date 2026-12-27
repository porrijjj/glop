/** What can be updated, behind a button in the header. */
import { useId, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import {
  type Newer,
  useNewer,
  useNewGlopper,
  useUnfinished,
  useUpdate,
  useUpdateAll,
  useUpdates,
  useUpdatingAll,
} from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { handsFocusTo, useRefocus } from '#page/pieces/refocus.ts';
import { canWork } from './extension-row.tsx';
import { Facts, WhatsNew } from './facts.tsx';
import { AllUpdated, Failed, GLOPPER, UpdateGlopper, UPDATING } from './updates.tsx';

const LABEL = 'Updates';

interface Props {
  project: ProjectId | undefined;
}

/** Once it is closed for good, the button beside it has the focus. */
const toNext = handsFocusTo((around) =>
  around.parentElement?.parentElement?.querySelector<HTMLElement>(':scope > button'),
);

/** Only there while something can be updated, and then until somebody closes it. */
export function Updates({ project }: Props) {
  const id = useId();
  const panel = useOpen();
  const [glopper, extensions] = [useNewGlopper(), useNewer()];
  useUnfinished(useUpdateAll(project));
  const isDone = !glopper && extensions.length === 0;
  const around = useRefocus<HTMLSpanElement>(isDone, panel.open);
  // Whoever has it open sees that it worked, and closes it
  if (isDone && !panel.open) return null;
  return (
    <span ref={around}>
      <span ref={toNext} className="contents">
        <Button look="plain" icon="update" label={LABEL} opens={{ id, kind: 'dialog', open: panel.open }} />
      </span>
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        {isDone ? <AllUpdated /> : <List glopper={glopper} extensions={extensions} project={project} />}
      </Panel>
    </span>
  );
}

interface ListProps extends Props {
  glopper: ReturnType<typeof useNewGlopper>;
  extensions: readonly Newer[];
}

/** One button under the list updates all of it that can work. */
function List({ glopper, extensions, project }: ListProps) {
  const going = useUpdates();
  const updateAll = useUpdateAll(project);
  const isRunning = useUpdatingAll();
  const restarts = glopper !== null;
  // What failed is tried again after the restart, since it can need the new Glopper
  const able = restarts ? extensions : extensions.filter((one) => canWork(going(one).failure, 'update'));
  return (
    <div className="w-glance max-w-full p-2">
      <Entries>
        {glopper && (
          <Row name="Glopper" version={glopper.version} repo={GLOPPER} isUpdating={isRunning} failed={glopper.why} />
        )}
        {extensions.map((one) => {
          const { isUpdating, failure } = going(one);
          return <Row key={one.id} {...one} isUpdating={isUpdating || (isRunning && restarts)} failed={failure?.why} />;
        })}
      </Entries>
      {(restarts || able.length > 0) && (
        <Foot
          project={project}
          only={able.length === 1 ? able[0] : undefined}
          isAlone={extensions.length === 1}
          count={able.length}
          restarts={restarts}
          onAll={() => updateAll({ extensions: able, restarts })}
        />
      )}
    </div>
  );
}

interface FootProps extends Props {
  /** How many extensions can be updated, and the one when there is just one. */
  count: number;
  only: Newer | undefined;
  /** Whether nothing else stands above the button, so it needs no name. */
  isAlone: boolean;
  /** Whether Glopper itself can be updated too. */
  restarts: boolean;
  onAll: () => void;
}

/** The one button under all of them. What is the only one is updated by itself. */
function Foot({ project, count, only, isAlone, restarts, onAll }: FootProps) {
  const isRunning = useUpdatingAll();
  const update = useUpdate(project);
  const isUpdating = useUpdates()(only ?? { id: '' }).isUpdating || isRunning;
  const button = useRefocus<HTMLDivElement>(isUpdating);
  return (
    <div ref={button} className="mt-3 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-3 text-2">
      {restarts && count === 0 ? (
        <UpdateGlopper />
      ) : (
        <>
          {restarts && <span className="text-1 text-soft">Glopper will restart</span>}
          <Button look="main" off={isUpdating} onClick={() => (only && !restarts ? update(only) : onAll())}>
            {isUpdating ? UPDATING : only && !restarts ? (isAlone ? 'Update' : `Update ${only.name}`) : 'Update all'}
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
  isUpdating: boolean;
  failed: string | undefined;
}

const Row = ({ name, version, repo, isUpdating, failed }: RowProps): ReactNode => (
  <Entry
    name={name}
    quiet={
      <Facts all={[`Version ${version}`, <WhatsNew key="new" repo={repo} />, isUpdating ? UPDATING : undefined]} />
    }
    notice={<Failed why={isUpdating ? undefined : failed} />}
  />
);
