/** The button for updates in the header, which is always there. */
import { useId } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useLook, useNewer, useNewGlopper, useUnfinished, useUpdateAll } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import { useFailedUpdate } from './failed-update.ts';
import { Foot, List } from './update-list.tsx';
import { AllUpdated } from './updates.tsx';
import { WithRetry } from './with-retry.tsx';

const LABEL = 'Updates';

/** Looks for updates while there are none, and has the list of them once there are. */
export function Updates({ project }: { project: ProjectId | undefined }) {
  const id = useId();
  const panel = useOpen();
  const [glopper, extensions] = [useNewGlopper(), useNewer()];
  const { why: unseen, isLooking, look, forget } = useLook();
  useUnfinished(useUpdateAll(project));
  useFailedUpdate(glopper.stopped);
  const isDone = !glopper.ready && extensions.length === 0;
  const isEmpty = isDone && !glopper.coming;
  const all = [glopper.failed && glopper.why, unseen].filter((one) => one !== undefined);
  const why = all.length > 0 ? all.join(' ') : undefined;
  const around = useRefocus<HTMLSpanElement>(`${isDone} ${why}`, panel.open);
  const press = () => {
    if (panel.open) return;
    forget();
    if (isDone) look();
  };
  return (
    <span ref={around} className={isDone ? '' : 'text-blue'}>
      <Button
        look="plain"
        icon={isDone ? 'refresh' : 'update'}
        label={isDone ? 'Check for updates' : LABEL}
        opens={{ id, kind: 'dialog', open: panel.open }}
        onClick={press}
      />
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <div className="grid w-glance max-w-full gap-3 p-2">
          {!isEmpty && <List glopper={glopper} extensions={extensions} />}
          {why !== undefined && <WithRetry why={why} canRetry isRetrying={isLooking} onRetry={look} />}
          {why === undefined && isLooking && !glopper.coming && <p className="text-soft">Checking for updates…</p>}
          {why === undefined && !isLooking && isEmpty && <AllUpdated isAll={glopper.isTold} />}
          {!isDone && <Foot glopper={glopper} extensions={extensions} project={project} />}
        </div>
      </Panel>
    </span>
  );
}
