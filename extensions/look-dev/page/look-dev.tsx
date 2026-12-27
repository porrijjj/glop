/** What each tab of Look dev has in common. It shows the pieces of the page and what they are for, and nothing of the open project. */
import { useMemo, type ComponentType, type MouseEvent, type ReactNode } from 'react';
import { Glance, ProjectContext, RecordCard, Room, useProject, useShown } from '#page/for-pieces.ts';
import { PROJECT } from './sample/lists.ts';
import { isKnown, names, recordOf } from './sample/records.ts';
import { NOBODY, setupWith } from './sample/setup.ts';

/** Every link that stays in Glopper leads somewhere in the open project, which these examples are not of. */
const stay = (event: MouseEvent) => {
  if (event.target instanceof Element && event.target.closest('a[href^="#"]')) event.preventDefault();
};

const Glanced = ({ id }: { id: string }) => {
  const shown = useShown()(names);
  return isKnown(id) && <RecordCard shown={shown} row={recordOf(id)} />;
};

export function LookDev({ children }: { children: ReactNode }) {
  const { fileTypes } = useProject().setup;
  const project = useMemo(() => ({ id: PROJECT, setup: setupWith(fileTypes), you: NOBODY }), [fileTypes]);
  return (
    <ProjectContext value={project}>
      <Glance draw={(id) => <Glanced id={id} />}>
        <Room kind="read">
          <div className="look-dev" onClickCapture={stay}>
            {children}
          </div>
        </Room>
      </Glance>
    </ProjectContext>
  );
}

/** The sections of a tab, in their order. `from` has the files in its folder. */
interface SectionsProps {
  of: object;
  from: Readonly<Record<string, ComponentType>>;
  /** What somebody has to know about all of them. */
  note?: string;
}

export const Sections = ({ of, from, note }: SectionsProps) => (
  <LookDev>
    {note !== undefined && <p className="quiet">{note}</p>}
    {Object.keys(of).map((section) => {
      const Shown = Object.entries(from).find(([file]) => file.endsWith(`/${section}.tsx`))?.[1];
      return Shown && <Shown key={section} />;
    })}
  </LookDev>
);
