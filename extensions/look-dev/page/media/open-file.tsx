import { useState } from 'react';
import { type Pin, PinButton, Viewer } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, useOpen } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Named, Topic } from '#extensions/look-dev/page/topic.tsx';

const file = {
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

/** Where a file fills its place, its buttons stand in whatever is above it. */
function InPlace() {
  const [above, setAbove] = useState<Element | null>(null);
  const open = useOpen({ file, comments: COMMENTS, side: 'comments' });
  return (
    <div className="framed tall-file">
      <div ref={setAbove} className="above-file" />
      <Viewer {...open} above={above} corner />
    </div>
  );
}

const pinOf = (id: string, number: string, text: string, resolved = false): Pin => ({
  id,
  number,
  text,
  spot: {},
  resolved,
});
const Alone = ({ pin, chosen = false }: { pin: Pin; chosen?: boolean }) => (
  <PinButton pin={pin} chosen={chosen} choose={() => {}} />
);

export default function OpenFile() {
  return (
    <Topic
      name="What every open file has"
      about="One side bar holds the comments, the file info, and the display options, one at a time and never over the file. Drag its edge to resize it."
    >
      <Example
        name="Comments on a spot"
        about="Each has the number of its pin. Choose Mark spot, then click for a point or drag for an area. The name in the corner opens File info."
        wide
      >
        <InPlace />
      </Example>
      <Example name="Pins">
        <Named
          rows={[
            ['Open', <Alone key="open" pin={pinOf('open', '1', 'Too thin.')} />],
            ['Chosen', <Alone key="chosen" pin={pinOf('chosen', '1', 'Too thin.')} chosen />],
            [
              'Resolved, only while its comment is chosen',
              <Alone key="done" pin={pinOf('done', '3', 'Lower.', true)} />,
            ],
          ]}
        />
      </Example>
      <Example name="File info" about="What is known about the file, where it is from, and what made it." wide>
        <Open file={file} side="info" />
      </Example>
    </Topic>
  );
}
