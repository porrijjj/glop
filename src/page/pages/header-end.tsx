/** The right end of the header: what can be updated, while there is anything, and Settings. */
import { useId } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { settingsAt } from '#page/data/address.ts';
import { useDoing, useNewer, useNewGlopper, type Newer } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Entry } from '#page/pieces/entry.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { Facts, WhatsNew } from './facts.tsx';
import { SETTINGS } from './popup-title.tsx';
import { Failed, GLOPPER, UpdateExtension, UpdateGlopper } from './updates.tsx';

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

/** Only there while something can be updated. */
function Updates({ project }: { project: ProjectId | undefined }) {
  const id = useId();
  const panel = useOpen();
  const [glopper, extensions] = [useNewGlopper(), useNewer()];
  if (!glopper && extensions.length === 0) return null;
  return (
    <span>
      <Button look="plain" icon="update" label={LABEL} opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <div className="w-glance max-w-full p-2">
          <Entries>
            {glopper && (
              <Entry
                name="Glopper"
                quiet={<Facts all={[`Version ${glopper.version}`, <WhatsNew key="new" repo={GLOPPER} />]} />}
                notice={<Failed why={glopper.why} />}
              >
                <UpdateGlopper />
              </Entry>
            )}
            {extensions.map((one) => (
              <NewerRow key={one.id} newer={one} project={project} />
            ))}
          </Entries>
        </div>
      </Panel>
    </span>
  );
}

function NewerRow({ newer, project }: { newer: Newer; project: ProjectId | undefined }) {
  const doing = useDoing(project);
  return (
    <Entry
      name={newer.name}
      quiet={<Facts all={[`Version ${newer.version}`, <WhatsNew key="new" repo={newer.repo} />]} />}
      notice={<Failed why={doing.failed} />}
    >
      <UpdateExtension newer={newer} doing={doing} />
    </Entry>
  );
}
