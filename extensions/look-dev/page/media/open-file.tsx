import { useState } from 'react';
import { Icon, type Pin, PinButton, PlayButton, TimeBar, Viewer } from '#page/for-pieces.ts';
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

const nothing = () => {};
const still = (tell: (at: number) => void) => {
  tell(2);
  return nothing;
};

const Player = () => (
  <Example name="Media player" about="Everything that plays has the same controls. Starting one stops any other.">
    <Named
      rows={[
        ['Play', <PlayButton key="play" does="play" press={nothing} />],
        ['Pause, to go on from here', <PlayButton key="pause" does="pause" press={nothing} />],
        [
          'Stop, on cards and tiles, where it always starts over',
          <PlayButton key="stop" does="stop" press={nothing} />,
        ],
        [
          'Position, which you can drag',
          <div key="bar" className="plays-bar">
            <TimeBar seconds={5} follow={still} seek={nothing} letGo={nothing} />
          </div>,
        ],
      ]}
    />
  </Example>
);

export default function OpenFile() {
  return (
    <Topic
      name="File viewer"
      about="Every open file shares one resizable sidebar for Comments, File info, and Display options, shown one at a time without covering the file."
    >
      <Example
        name="Pinned comments"
        about={
          <>
            Each numbered pin on the file belongs to the comment with that number. To add one, press{' '}
            <Icon name="target" label="Mark a spot" /> beside the text box, then click a point or drag over an area.
          </>
        }
        wide
      >
        <InPlace />
      </Example>
      <Example name="Pins">
        <Named
          rows={[
            ['Open', <Alone key="open" pin={pinOf('open', '1', 'Too thin.')} />],
            ['Selected', <Alone key="chosen" pin={pinOf('chosen', '1', 'Too thin.')} chosen />],
            ['Resolved (while selected)', <Alone key="done" pin={pinOf('done', '3', 'Lower.', true)} />],
          ]}
        />
      </Example>
      <Example
        name="File info"
        about="Displays the file’s note, format metadata, sources, licenses, and tools used to create it."
        wide
      >
        <Open file={file} side="info" />
      </Example>
      <Player />
    </Topic>
  );
}
