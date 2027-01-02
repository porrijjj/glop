/** Settings of Glopper on this computer, in the popup. It also opens without a project. */
import { Activity, useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { settingsAt, useOver, type Link } from '#page/data/address.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import type { Notes } from './extension-rows.tsx';
import { PopupFrame } from './popup-frame.tsx';
import { PopupTitle, SETTINGS } from './popup-title.tsx';
import { General } from './settings-general.tsx';
import { Library } from './settings-library.tsx';
import { OF_PROJECT, OfProject } from './settings-of-project.tsx';

/** The ID of its title. */
const TITLE = 'settings';

const OF_COMPUTER = [
  { id: 'general', name: 'General' },
  { id: 'library', name: 'Library' },
];

interface Props {
  tab: string;
  before: Link | undefined;
  /** The one that is open. */
  project: ProjectId | undefined;
}

function Settings({ tab, before, project }: Props) {
  const tabs = project === undefined ? OF_COMPUTER : [...OF_COMPUTER, ...OF_PROJECT];
  const open = tabs.find(({ id }) => id === tab)?.id ?? 'general';
  const [notes, setNotes] = useState<Notes>({});
  // Never in the address, so no link opens the form
  const [isAdding, setAdding] = useState(false);
  const addLibrary = () => {
    setAdding(true);
    location.hash = settingsAt('library');
  };
  return (
    <>
      <PopupTitle id={TITLE} before={before} open>
        <span className="text-4 font-3 tracking-snug">{SETTINGS}</span>
      </PopupTitle>
      <Tabs label={SETTINGS} tabs={tabs.map((one) => Object.assign({ href: settingsAt(one.id) }, one))} open={open} />
      <div key={open} className="sections-room ends-clear min-h-0 flex-1 overflow-auto">
        {open === 'general' && <General />}
        {open === 'library' && (
          <Library {...{ project, notes, setNotes }} isAdding={isAdding} onAdding={() => setAdding(false)} />
        )}
        {project !== undefined && <OfProject {...{ open, project, notes, setNotes, addLibrary }} />}
      </div>
    </>
  );
}

/** It needs no project, so it stays as it is when one is read. While another link is the last one, only that shows. */
export function SettingsOver({ project }: { project?: ProjectId }) {
  const links = useOver();
  const at = links.findLastIndex(({ kind }) => kind === 'settings');
  const link = links[at];
  if (link?.kind !== 'settings') return null;
  return (
    <Activity mode={at === links.length - 1 ? 'visible' : 'hidden'}>
      <PopupFrame title={TITLE} size="popup-column">
        <Settings tab={link.tab} before={links[at - 1]} project={project} />
      </PopupFrame>
    </Activity>
  );
}
