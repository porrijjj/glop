import { useState, type MouseEvent } from 'react';
import { Icon, PinButton, Tabs } from '#page/for-pieces.ts';
import { Examples, HERE, type Part } from '#extensions/look-dev/page/part.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { pinOf } from '#extensions/look-dev/page/sample/pins.ts';
import { samplesOf } from '#extensions/look-dev/page/sample/types.tsx';
import { Open, useFileTypes } from '#extensions/look-dev/page/sample/viewing.tsx';

const LANTERN = {
  ...FILES.lantern,
  info: {
    ...FILES.lantern.info,
    note: 'The front view that everything else is measured against.',
    sources: [
      {
        name: 'Harbor lamps of the north',
        link: 'https://example.com/lamps',
        author: 'Mara Quill',
        license: { name: 'CC BY 4.0', link: 'https://example.com/license' },
      },
    ],
  },
};

const COMMENTS = [
  { who: 'theo', text: 'This ring is too thin to hold in a glove.', spot: { box: [0.3, 0.08, 0.14, 0.16] } },
  {
    who: 'iris',
    text: 'The flame should be the brightest point.',
    spot: { box: [0.35, 0.56, 0, 0] },
    reply: { who: 'maker', text: 'It is now twice as bright as the glass.' },
  },
  { who: 'theo', text: 'Move the whole lantern a bit down.', resolved: true },
] as const;

const hrefOf = (id: string) => `${HERE}/${id}`;

/** Every type of file that the project knows, one at a time. Its tabs are links as everywhere, and none leads away from here. */
function Types() {
  const types = useFileTypes();
  const [picked, setPicked] = useState(types[0]?.id);
  const open = types.find(({ id }) => id === picked);
  const pick = (event: MouseEvent) => {
    const to = event.target instanceof Element && event.target.closest('a')?.getAttribute('href');
    const next = types.find(({ id }) => hrefOf(id) === to);
    if (next) setPicked(next.id);
  };
  return (
    <div className="stack">
      <div onClickCapture={pick}>
        <Tabs
          label="File types"
          open={picked}
          tabs={types.map(({ id, name, icon }) => ({ id, name, icon, href: hrefOf(id) }))}
        />
      </div>
      {open && (
        <Examples
          key={picked}
          of={samplesOf(open.id) ?? [{ name: `${open.name}, from an extension`, shows: <Icon name={open.icon} /> }]}
        />
      )}
    </div>
  );
}

const nothing = () => {};
const Pins = () => (
  <div className="side-by-side wide-gaps">
    <PinButton pin={pinOf('open', '1', 'Too thin.')} chosen={false} choose={nothing} />
    <PinButton pin={pinOf('chosen', '2', 'Too wide.')} chosen choose={nothing} />
    <PinButton pin={pinOf('done', '3', 'Lower.', true)} chosen={false} choose={nothing} />
  </div>
);

export default {
  name: 'Open file',
  about: 'Shows a file in full view, with everything known about it.',
  examples: [
    { name: 'By file type', size: 'wide', shows: <Types /> },
    {
      name: 'Comments on a picture',
      size: 'wide',
      shows: <Open file={LANTERN} comments={COMMENTS} side="comments" />,
    },
    { name: 'Pins: open, selected, resolved', shows: <Pins /> },
    { name: 'File info', size: 'wide', shows: <Open file={LANTERN} side="info" /> },
    {
      name: 'Comparison',
      size: 'wide',
      shows: <Open file={FILES.boat} other={{ own: 'Sketch', name: 'Build', file: FILES.boatBuilt, way: 'split' }} />,
    },
  ],
  rules: [
    'Nothing covers the file except its name and the pins of comments.',
    'Comments, File info, and Display options share one sidebar, one at a time.',
    'The scroll wheel zooms pictures and 3D models, and scrolls text and tables.',
    'A comparison uses the same controls for both files.',
  ],
} satisfies Part;
