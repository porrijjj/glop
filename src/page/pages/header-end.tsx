/** The right end of the header: what can be updated, while there is anything, and Settings. */
import { useId, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { settingsAt } from '#page/data/address.ts';
import { useNewer, useNewGlopper, useUpdate, useUpdateAll, useUpdatingAll, type Newer } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { Facts, WhatsNew } from './facts.tsx';
import { SETTINGS } from './popup-title.tsx';
import { Failed, GLOPPER, UpdateExtension, UpdateGlopper, UPDATING } from './updates.tsx';

export const HeaderEnd = ({ project }: { project: ProjectId | undefined }) => (
  <span className="ml-auto flex gap-1">
    <Updates project={project} />
    <Button
      look="plain"
      icon="gear"
      label={SETTINGS}
      onClick={() => {
        location.hash = settingsAt('general');
      }}
    />
  </span>
);

const LABEL = 'Updates';

/** Only there while something can be updated. One button under the list updates all of it. */
function Updates({ project }: { project: ProjectId | undefined }) {
  const id = useId();
  const panel = useOpen();
  const [glopper, extensions] = [useNewGlopper(), useNewer()];
  const updateAll = useUpdateAll(project);
  const isRunning = useUpdatingAll();
  if (!glopper && extensions.length === 0) return null;
  const [only, ...others] = extensions;
  const restarts = glopper !== null;
  const one = restarts ? <UpdateGlopper /> : only && <UpdateExtension id={only.id} project={project} />;
  const isOne = restarts ? only === undefined : others.length === 0;
  return (
    <span>
      <Button look="plain" icon="update" label={LABEL} opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <div className="w-glance max-w-full p-2">
          <Entries>
            {glopper && (
              <Row
                name="Glopper"
                version={glopper.version}
                repo={GLOPPER}
                isUpdating={isRunning}
                failed={glopper.why}
              />
            )}
            {extensions.map((newer) => (
              <NewerRow key={newer.id} newer={newer} project={project} isWaiting={isRunning && restarts} />
            ))}
          </Entries>
          <div className="mt-3 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-3 text-2">
            {isOne && !isRunning ? (
              one
            ) : (
              <>
                {restarts && <span className="text-1 text-soft">Glopper will restart</span>}
                <UpdateAll
                  isRunning={isRunning}
                  onClick={() => updateAll({ extensions: extensions.map((newer) => newer.id), restarts })}
                />
              </>
            )}
          </div>
        </div>
      </Panel>
    </span>
  );
}

const UpdateAll = ({ isRunning, onClick }: { isRunning: boolean; onClick: () => void }) => (
  <Button look="main" off={isRunning} onClick={onClick}>
    {isRunning ? UPDATING : 'Update all'}
  </Button>
);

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

interface NewerProps {
  newer: Newer;
  project: ProjectId | undefined;
  /** One that failed is tried again after the restart. */
  isWaiting: boolean;
}

function NewerRow({ newer: { id, ...newer }, project, isWaiting }: NewerProps) {
  const { isUpdating, failed } = useUpdate(id, project);
  return <Row {...newer} isUpdating={isUpdating || isWaiting} failed={failed} />;
}
