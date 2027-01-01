import { useId } from 'react';
import { Button, Pairs, Panel, RecordLink, useOpen, useShown, WarningsButton } from '#page/for-pieces.ts';
import { Open, type Part } from '#extensions/look-dev/page/part.tsx';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';

const FACTS = [
  { id: 'harness', name: 'Agent harness', value: 'Workbench 4' },
  { id: 'model', name: 'Agent model', value: 'Heron 2' },
];

function Facts() {
  const id = useId();
  const panel = useOpen();
  return (
    <span>
      <Button look="plain" icon="info" label="Event info" opens={{ id, kind: 'dialog', open: panel.open }} />
      <Panel id={id} label="Event info" kind="dialog" {...panel}>
        <div className="in-popover">
          <Pairs facts={FACTS} />
        </div>
      </Panel>
    </span>
  );
}

/** Word for word what `wanted.ts` and `setting-problems.ts` of the backend say. An extension can't import from there. */
const WARNINGS = [
  'Extension flags isn’t installed, and this project doesn’t include a download link for it. Ask whoever added it where to get it.',
  'glopper/pages.json: Tab Banners references property fabric, which is not available for these records',
];

function Named() {
  const shown = useShown()(names);
  return <RecordLink shown={shown} row={recordOf('lantern')} />;
}

export default {
  name: 'Popover',
  about: 'Details or a short list that opens from a button.',
  examples: [
    {
      name: 'Details',
      size: 'card',
      shows: (
        <Open>
          <Facts />
        </Open>
      ),
    },
    {
      name: 'List',
      size: 'card',
      shows: (
        <Open>
          <WarningsButton warnings={WARNINGS} />
        </Open>
      ),
    },
    { name: 'Card beside a name', shows: <Named /> },
  ],
  rules: [
    'Opens below its button with left edges aligned (or right edges aligned at the right end of a row).',
    'Never wider than a card.',
    'Escape or a click outside closes it.',
    'The card beside a name opens when you point at the name, and nothing inside it is clickable.',
    'To choose from options, use a menu. To confirm something, use a popup.',
  ],
} satisfies Part;
