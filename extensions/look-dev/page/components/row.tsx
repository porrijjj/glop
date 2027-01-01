import { useState } from 'react';
import { Button, Entries, Entry, Finding, Findings, More, Notice } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { type Has, Whole } from '#extensions/look-dev/page/sample/whole.tsx';

const ALONE: Has = { view: 'list', types: ['asset'], records: ['lantern', 'boat'] };
const UNDER: Has = {
  view: 'list',
  types: ['tasks/epic', 'tasks/task'],
  records: ['pier', 'hook', 'cage'],
  nests: true,
};

const nothing = () => {};

const Flags = ({ failed }: { failed?: string }) => (
  <Entry
    name="Flags"
    says="Make and review flags."
    quiet="1.2.0 · Bakers"
    notice={failed !== undefined && <Notice tone="red">{failed}</Notice>}
  >
    <Button look="main">Update to 1.3.0</Button>
    <More
      name="Flags"
      deeds={[{ name: 'Open repo', href: 'https://example.com/flags' }]}
      last={[{ name: 'Remove from project', onChoose: nothing }]}
    />
  </Entry>
);

function Found() {
  const [all, setAll] = useState(true);
  const [open, setOpen] = useState(false);
  return (
    <Findings name="Results" count={2} first open={all} onFold={setAll}>
      <Finding
        name="Outline"
        of={{ says: 'Failed' }}
        says="The hook is a quarter thinner than in the drawing."
        fold={{ open, onFold: setOpen }}
      >
        Compared from the front, at the height of the player’s eyes.
      </Finding>
      <Finding name="Colors" of={{ says: 'Passed' }} says="All four materials match the sheet." />
    </Findings>
  );
}

export default {
  name: 'Row',
  about: 'A single line in a list.',
  examples: [
    { name: 'Record', size: 'half', shows: <Whole name="Record" start={ALONE} /> },
    { name: 'Nested', size: 'half', shows: <Whole name="Nested" start={UNDER} /> },
    {
      name: 'With buttons',
      size: 'half',
      shows: (
        <Entries>
          <Flags />
        </Entries>
      ),
    },
    {
      name: 'With an error',
      size: 'half',
      shows: (
        <Entries>
          <Flags failed="Could not reach https://example.com/flags" />
        </Entries>
      ),
    },
    { name: 'With text beside it', size: 'wide', shows: <Found /> },
  ],
  rules: [
    'Clicking anywhere on a row opens it; only the arrow expands or collapses nested rows.',
    'When a list is sorted by a number, share, or date, each row shows that value at the end of the second line.',
    'Names at the same nesting depth align vertically, with or without a picture.',
    'Buttons sit at the right end; other actions go behind More actions.',
  ],
} satisfies Part;
