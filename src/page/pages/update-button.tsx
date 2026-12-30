/** The button for updates in the header, which is always there. */
import { useId } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useLook, useNewer, useNewGlopper, useUnfinished, useUpdateAll } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Failed, Notice } from '#page/pieces/notice.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { useRefocus } from '#page/pieces/refocus.ts';
import { useFailedUpdate } from './failed-update.ts';
import { Foot, List } from './update-list.tsx';
import { Retry } from './with-retry.tsx';

const LABEL = 'Updates';

/** `isAll` is whether that is known of Glopper too. */
const AllUpdated = ({ isAll }: { isAll: boolean }) => (
  <Notice tone="green">{isAll ? 'All up to date.' : 'All extensions are up to date.'}</Notice>
);

/** Looks for updates while there are none, and has the list of them once there are. Its label says which of the two, or only its color would. */
export function Updates({ project }: { project: ProjectId | undefined }) {
  const id = useId();
  const panel = useOpen();
  const [glopper, extensions] = [useNewGlopper(), useNewer()];
  const { why: unseen, isLooking, look, forget } = useLook();
  useUnfinished(useUpdateAll(project));
  useFailedUpdate(glopper, panel.open);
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
    <span ref={around} className={isDone ? '' : 'text-green-fill'}>
      <Button
        look="plain"
        icon="update"
        label={isDone ? 'Check for updates' : LABEL}
        opens={{ id, kind: 'dialog', open: panel.open }}
        onClick={press}
      />
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <div className="grid w-glance max-w-full gap-3 p-2">
          {!isEmpty && <List glopper={glopper} extensions={extensions} />}
          <Failed why={why} />
          {why === undefined && isLooking && !glopper.coming && <p className="text-soft">Checking for updates…</p>}
          {why === undefined && !isLooking && isEmpty && <AllUpdated isAll={glopper.isTold} />}
          <Foot
            glopper={glopper}
            extensions={extensions}
            project={project}
            retry={why === undefined ? undefined : <Retry isRetrying={isLooking} onRetry={look} />}
          />
        </div>
      </Panel>
    </span>
  );
}
