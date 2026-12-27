/** Every type of file that the project knows, one at a time and all with the same layout, however many there are. */
import { useState, type MouseEvent } from 'react';
import { type File, Icon, PlayButton, Tabs, TimeBar } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small, useFileTypes, Within } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

type OpenProps = Parameters<typeof Open>[0];
/** What it has to show of itself. */
interface Sample extends Pick<OpenProps, 'comments'> {
  about: string;
  file: File;
  /** In a text it looks another way than in full. */
  within?: true;
  /** It has a player. */
  plays?: true;
  /** What only this type has. */
  more?: readonly (OpenProps & { name: string; says: string })[];
}

const SAMPLES: Readonly<Record<string, Sample>> = {
  image: {
    about: 'Supports comments pinned to a point or dragged region.',
    file: FILES.boat,
    within: true,
    comments: [
      { who: 'theo', text: 'Make the bow a little higher.', spot: { box: [0.05, 0.66, 0.2, 0.24] } },
      { who: 'iris', text: 'The mast stands right here.', spot: { box: [0.32, 0.3, 0, 0] } },
    ],
    more: [{ name: 'Animated image', says: 'Plays on hover when shown on a card.', file: FILES.flap }],
  },
  model: {
    about: 'Interactive 3D viewer: drag to orbit and scroll to zoom. Comments pin directly to points on the surface.',
    file: FILES.model,
    within: true,
    more: [
      {
        name: 'Display options',
        says: 'Controls global shading settings for all 3D models and visibility of individual objects in this file.',
        file: FILES.model,
        side: 'options',
      },
      {
        name: 'Animated model',
        says: 'Plays with standard media controls and provides an animation menu when multiple animations exist.',
        file: FILES.handle,
      },
      {
        name: 'Model comparison',
        says: 'Synchronizes camera rotation and zoom across both 3D models.',
        file: FILES.model,
        other: { own: 'Whole', name: 'Handle', file: FILES.handle, way: 'beside' },
      },
    ],
  },
  sound: {
    about: 'Waveform player supporting comments pinned to a timestamp or time range.',
    file: FILES.footstep,
    within: true,
    plays: true,
    comments: [
      { who: 'theo', text: 'The heel is right.', spot: { time: 0.01 } },
      { who: 'iris', text: 'The board creaks too long.', spot: { time: 0.1, until: 0.18 } },
    ],
  },
  video: {
    about: 'Video player supporting comments pinned to a timestamp or time range, optionally with a spot on the frame.',
    file: FILES.turn,
    within: true,
    comments: [
      { who: 'iris', text: 'The stripe is hard to see from this side.', spot: { time: 1, box: [0.3, 0.4, 0.2, 0.15] } },
    ],
  },
  markdown: { about: 'Formatted Markdown document with referenced files embedded inline.', file: FILES.notes },
  text: { about: 'Displays raw text without formatting.', file: FILES.sizes },
  code: { about: 'Syntax-highlighted source code with line numbers.', file: FILES.stackPy },
  json: { about: 'Formatted JSON viewer with collapsible objects and arrays.', file: FILES.stackJson },
  table: { about: 'Scrollable tabular view with sticky column headers.', file: FILES.planks },
};

const nothing = () => {};
const still = (tell: (at: number) => void) => {
  tell(2);
  return nothing;
};

const Player = () => (
  <Example
    name="Media player"
    about="Shared playback controls for all playable media. Only one player runs at a time, and card previews stop rather than pause."
  >
    <div className="side-by-side loose">
      <PlayButton does="play" press={nothing} />
      <PlayButton does="pause" press={nothing} />
      <PlayButton does="stop" press={nothing} />
    </div>
    <div className="plays-bar">
      <TimeBar seconds={5} follow={still} seek={nothing} letGo={nothing} />
    </div>
  </Example>
);

const OfType = ({ sample: { about, file, within, plays, comments, more } }: { sample: Sample }) => (
  <>
    <Example name="Thumbnail">
      <Small file={file} />
    </Example>
    {within && (
      <Example name="Inline">
        <Within file={file} />
      </Example>
    )}
    <Example name="Full" about={about} wide>
      <Open file={file} {...(comments && { comments, side: 'comments' })} />
    </Example>
    {plays && <Player />}
    {more?.map(({ name, says, ...open }) => (
      <Example key={name} name={name} about={says} wide>
        <Open {...open} />
      </Example>
    ))}
  </>
);

/** Its tabs are links as everywhere, and none of them leads away from here. */
const hrefOf = (id: string) => `${HERE}/${id}`;

export default function Types() {
  const types = useFileTypes();
  const [picked, setPicked] = useState(types[0]?.id);
  const open = types.find(({ id }) => id === picked);
  const pick = (event: MouseEvent) => {
    const to = event.target instanceof Element && event.target.closest('a')?.getAttribute('href');
    const next = types.find(({ id }) => hrefOf(id) === to);
    if (next) setPicked(next.id);
  };
  const sample = open && SAMPLES[open.id];
  return (
    <Topic
      name="File types"
      about="File types are provided by extensions and share the standard thumbnail, inline, and full views, followed by any type-specific features."
    >
      <div className="of-types" onClickCapture={pick}>
        <Tabs
          label="File types"
          open={picked}
          tabs={types.map(({ id, name, icon }) => ({ id, name, icon, href: hrefOf(id) }))}
        />
      </div>
      {sample && <OfType key={picked} sample={sample} />}
      {open && !sample && (
        <Example name={open.name} about="Added by a project extension. No built-in preview example is available here.">
          <Icon name={open.icon} />
        </Example>
      )}
    </Topic>
  );
}
