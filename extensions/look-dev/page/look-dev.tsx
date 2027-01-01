/** What each tab of Look dev has in common: the names of all its parts at the left, and the parts under each other. Nothing in it is of the open project. */
import { use, useEffect, useEffectEvent, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Glance, ProjectContext, RecordCard, Room, RoomContext, useProject, useShown } from '#page/for-pieces.ts';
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

interface Named {
  id: string;
  name: string;
}
interface Group {
  /** Left out where all of a tab are one group. */
  name?: string;
  parts: readonly Named[];
}

const partsIn = (room: Element | null) => [...(room?.querySelectorAll<HTMLElement>('[data-part]') ?? [])];

/** Tells which part is at the top while somebody scrolls. */
function Scrolled({ onPart }: { onPart: (id: string | undefined) => void }) {
  const room = use(RoomContext);
  const told = useEffectEvent(onPart);
  useEffect(() => {
    if (!room) return () => {};
    const look = () => {
      const top = room.getBoundingClientRect().top + room.clientHeight / 4;
      told(partsIn(room).findLast((part) => part.getBoundingClientRect().top <= top)?.dataset['part']);
    };
    look();
    room.addEventListener('scroll', look, { passive: true });
    return () => room.removeEventListener('scroll', look);
  }, [room]);
  return null;
}

interface Props {
  /** What the names at the left are of. */
  label: string;
  groups: readonly Group[];
  children: ReactNode;
}

export function LookDev({ label, groups, children }: Props) {
  const { fileTypes } = useProject().setup;
  const project = useMemo(() => ({ id: PROJECT, setup: setupWith(fileTypes), you: NOBODY }), [fileTypes]);
  const all = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<string>();
  const go = (id: string) =>
    partsIn(all.current)
      .find((part) => part.dataset['part'] === id)
      ?.scrollIntoView();
  return (
    <div ref={all} className="look-dev">
      <Names {...{ label, groups, now, go }} />
      <ProjectContext value={project}>
        <Glance draw={(id) => <Glanced id={id} />}>
          <Room kind="read">
            <Scrolled onPart={setNow} />
            <div onClickCapture={stay}>{children}</div>
          </Room>
        </Glance>
      </ProjectContext>
    </div>
  );
}

interface NamesProps extends Omit<Props, 'children'> {
  now: string | undefined;
  go: (id: string) => void;
}

const Names = ({ label, groups, now, go }: NamesProps) => (
  <nav aria-label={label} className="names">
    {groups.map(({ name, parts }) => (
      <div key={name ?? label}>
        {name !== undefined && <h2>{name}</h2>}
        {parts.map((part) => (
          <button
            key={part.id}
            type="button"
            aria-current={part.id === now ? 'true' : undefined}
            onClick={() => go(part.id)}
          >
            {part.name}
          </button>
        ))}
      </div>
    ))}
  </nav>
);
