/** Settings of Glopper on this computer, in the popup. It also opens without a project. */
import { useState } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { settingsAt, useOver, type Link } from '#page/data/address.ts';
import { Tabs } from '#page/pieces/tabs.tsx';
import type { Notes } from './extension-rows.tsx';
import { PopupFrame } from './popup-frame.tsx';
import { PopupTitle, SETTINGS } from './popup-title.tsx';
import { Extensions } from './settings-extensions.tsx';
import { General } from './settings-general.tsx';
import { Library } from './settings-library.tsx';

const TABS = [
  { id: 'general', name: 'General' },
  { id: 'extensions', name: 'Extensions' },
  { id: 'library', name: 'Library' },
];

interface Props {
  tab: string;
  before: Link | undefined;
  /** The ID of its title. */
  title: string;
  /** The one that is open. */
  project: ProjectId | undefined;
}

export function Settings({ tab, before, title, project }: Props) {
  const open = TABS.find(({ id }) => id === tab)?.id ?? 'general';
  const [notes, setNotes] = useState<Notes>({});
  // Never in the address, so no link opens the form
  const [isAdding, setAdding] = useState(false);
  const addLibrary = () => {
    setAdding(true);
    location.hash = settingsAt('library');
  };
  return (
    <>
      <PopupTitle id={title} before={before} open>
        <span className="text-4 font-3 tracking-snug">{SETTINGS}</span>
      </PopupTitle>
      <Tabs label={SETTINGS} tabs={TABS.map(({ id, name }) => ({ id, name, href: settingsAt(id) }))} open={open} />
      <div key={open} className="sections-room ends-clear min-h-0 flex-1 overflow-auto">
        {open === 'general' && <General />}
        {open === 'extensions' && <Extensions {...{ project, notes, setNotes, addLibrary }} />}
        {open === 'library' && (
          <Library {...{ project, notes, setNotes }} isAdding={isAdding} onAdding={() => setAdding(false)} />
        )}
      </div>
    </>
  );
}

/** For a page without a project, or while one is read. Nothing else opens over it then. */
export function SettingsAlone({ project }: { project?: ProjectId }) {
  const link = useOver().at(-1);
  if (link?.kind !== 'settings') return null;
  return (
    <PopupFrame title="settings" size="popup-column">
      <Settings tab={link.tab} before={undefined} title="settings" project={project} />
    </PopupFrame>
  );
}
