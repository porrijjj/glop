/** What each tab of Look dev has in common. It shows the pieces of the page, each with what it is for, and nothing of a project. */
import type { MouseEvent, ReactNode } from 'react';
import { Glance, Room } from '#page/for-pieces.ts';
import { drawCard } from './examples/glance.tsx';
import { HERE, Shown, type Topic } from './topic.tsx';

const stay = (event: MouseEvent) => {
  if (event.target instanceof Element && event.target.closest(`a[href="${HERE}"]`)) event.preventDefault();
};

export const LookDev = ({ children }: { children: ReactNode }) => (
  <Glance draw={drawCard}>
    <Room kind="read">
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- only the links in it are pressed, and the keyboard clicks them too */}
      <div className="look-dev" onClick={stay}>
        {children}
      </div>
    </Room>
  </Glance>
);

const examples = import.meta.glob<Topic[]>('./examples/*.tsx', { eager: true, import: 'default' });

/** The examples of these pieces. */
export const Pieces = ({ of }: { of: readonly string[] }) => (
  <LookDev>
    {of
      .flatMap((piece) => examples[`./examples/${piece}.tsx`] ?? [])
      .map((topic) => (
        <Shown key={topic.name} {...topic} />
      ))}
  </LookDev>
);
