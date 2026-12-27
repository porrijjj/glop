import { useState, type MouseEvent } from 'react';
import { Tabs } from '#page/for-pieces.ts';
import { ASSETS } from '#extensions/look-dev/page/sample/tabs.ts';
import { type Has, Tab } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

const TABS = [
  ['board', 'Open work'],
  ['check', 'Completed work'],
  ['shapes', 'Assets'],
  ['person', 'Team'],
  ['clock', 'Activity'],
  ['wrench', 'Tools'],
  ['sound', 'Sounds'],
] as const;
const FOUR: Has = { ...ASSETS, records: ['lantern', 'boat', 'narrow', 'toy'] };
const hrefOf = (id: string) => `${HERE}/${id}`;

function Many() {
  const [open, setOpen] = useState<string>('board');
  const pick = (event: MouseEvent) => {
    const to = event.target instanceof Element && event.target.closest('a')?.getAttribute('href');
    const next = TABS.find(([id]) => hrefOf(id) === to);
    if (next) setOpen(next[0]);
  };
  return (
    <div className="little-room" onClickCapture={pick}>
      <Tabs
        label="Example"
        open={open}
        tabs={TABS.map(([icon, name]) => ({ id: icon, name, icon, href: hrefOf(icon) }))}
      />
    </div>
  );
}

export default function PageLayout() {
  return (
    <Topic
      name="Page layout"
      about="The tabs and the toolbar stay in place, and only what is below them scrolls. Every view fits the room it is in, not the window."
    >
      <Example
        name="Tabs"
        about="Always one row. When they don’t all fit, that end fades and gets an arrow. Drag the row or press the arrow to see the others."
      >
        <Many />
      </Example>
      <Example
        name="Narrow container"
        about="A tab in the width of a phone. The toolbar gets smaller, and cards stand two in a row."
      >
        <div className="little-room">
          <Tab name="Narrow container" start={FOUR} views={['list', 'grid']} />
        </div>
      </Example>
    </Topic>
  );
}
