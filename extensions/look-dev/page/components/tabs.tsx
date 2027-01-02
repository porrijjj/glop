import { useState, type ComponentProps, type MouseEvent } from 'react';
import { Tabs } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';

const hrefOf = (id: string) => `${HERE}/${id}`;
type Props = Pick<ComponentProps<typeof Tabs>, 'label' | 'look'> & {
  tabs: readonly Omit<ComponentProps<typeof Tabs>['tabs'][number], 'href'>[];
  start: string;
};

/** Its tabs are links as everywhere, and none of them leads away from here. */
function Row({ tabs, start, ...row }: Props) {
  const [open, setOpen] = useState(start);
  const pick = (event: MouseEvent) => {
    const to = event.target instanceof Element && event.target.closest('a')?.getAttribute('href');
    const next = tabs.find(({ id }) => hrefOf(id) === to);
    if (next) setOpen(next.id);
  };
  return (
    <div onClickCapture={pick}>
      <Tabs {...row} open={open} tabs={tabs.map((tab) => ({ ...tab, href: hrefOf(tab.id) }))} />
    </div>
  );
}

const PAGE = [
  { id: 'open', name: 'Open work', icon: 'board' },
  { id: 'completed', name: 'Completed work', icon: 'check' },
  { id: 'activity', name: 'Activity', icon: 'clock' },
] as const;
const MORE = [
  ...PAGE,
  { id: 'assets', name: 'Assets', icon: 'shapes' },
  { id: 'team', name: 'Team', icon: 'person' },
  { id: 'tools', name: 'Tools', icon: 'wrench' },
] as const;
const APART = [
  { id: 'general', name: 'General' },
  { id: 'library', name: 'Library' },
  { id: 'extensions', name: 'Extensions', apart: true },
  { id: 'folders', name: 'Folders' },
] as const;
const STAGES = [
  { id: 'details', name: 'Details' },
  { id: 'sketch', name: 'Sketch', tone: { tone: 'green' }, title: 'Done' },
  { id: 'build', name: 'Build', tone: { tone: 'blue' }, title: 'In progress' },
  { id: 'paint', name: 'Paint', tone: { tone: 'plain', weak: true }, title: 'Waiting' },
] as const;

export default {
  name: 'Tabs',
  about: 'Switches between views within a page or open record.',
  examples: [
    { name: 'Tabs', size: 'half', shows: <Row label="Tabs" start="open" tabs={PAGE} /> },
    { name: 'Groups', size: 'half', shows: <Row label="Groups" start="general" tabs={APART} /> },
    { name: 'Stages', size: 'half', shows: <Row label="Stages" start="build" look="stages" tabs={STAGES} /> },
    { name: 'More than fit', size: 'half', shows: <Row label="More than fit" start="open" tabs={MORE} /> },
  ],
  rules: [
    'Always a single row; when tabs overflow, the end fades with an arrow.',
    'A line separates tabs about different things.',
    'Tabs stay pinned while the page scrolls.',
    'A tab stays visible even when empty.',
    'Only a stage tab has a colored underline showing its workflow progress.',
  ],
} satisfies Part;
