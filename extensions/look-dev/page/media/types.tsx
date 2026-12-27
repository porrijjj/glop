/** Every type of file that the project knows, one at a time and all with the same layout, however many there are. */
import { useState, type MouseEvent } from 'react';
import { type File, Icon, PlayButton, Tabs, TimeBar } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small, useFileTypes, Within } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

type OpenProps = Parameters<typeof Open>[0];
/** What it has to show of itself. */
interface Sample extends Pick<OpenProps, 'comments'> {
  /** Another type has the same name. */
  name?: string;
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
    about: 'Comments point at a spot or an area.',
    file: FILES.boat,
    within: true,
    comments: [
      { who: 'theo', text: 'Make the bow a little higher.', spot: { box: [0.05, 0.66, 0.2, 0.24] } },
      { who: 'iris', text: 'The mast stands right here.', spot: { box: [0.32, 0.3, 0, 0] } },
    ],
    more: [{ name: 'One that moves', says: 'On a card it moves while you point at it.', file: FILES.flap }],
  },
  model: {
    about: 'Drag to turn it and scroll to zoom. Comments point at a place on its surface.',
    file: FILES.model,
    within: true,
    more: [
      {
        name: 'Display options',
        says: 'How all models are drawn, and which objects of this one show.',
        file: FILES.model,
        side: 'options',
      },
      {
        name: 'One that moves',
        says: 'It plays like a video, and one with several animations has a menu for them.',
        file: FILES.handle,
      },
      {
        name: 'Compared',
        says: 'Both turn together.',
        file: FILES.model,
        other: { own: 'Whole', name: 'Handle', file: FILES.handle, way: 'beside' },
      },
    ],
  },
  sound: {
    about: 'Comments point at a moment or a stretch.',
    file: FILES.footstep,
    within: true,
    plays: true,
    comments: [
      { who: 'theo', text: 'The heel is right.', spot: { time: 0.01 } },
      { who: 'iris', text: 'The board creaks too long.', spot: { time: 0.1, until: 0.18 } },
    ],
  },
  video: {
    about: 'Comments point at a moment, and at a spot in the picture too.',
    file: FILES.turn,
    within: true,
    comments: [
      { who: 'iris', text: 'The stripe is hard to see from this side.', spot: { time: 1, box: [0.3, 0.4, 0.2, 0.15] } },
    ],
  },
  markdown: { name: 'Markdown', about: 'A document, with the files it names between its words.', file: FILES.notes },
  text: { about: 'Plain text, as it is written.', file: FILES.sizes },
  code: { about: 'In the colors of its language and with line numbers.', file: FILES.stackPy },
  json: { about: 'Its parts open and close.', file: FILES.stackJson },
  table: { about: 'Rows and columns, with the names of the columns always in sight.', file: FILES.planks },
};

const nothing = () => {};
const still = (tell: (at: number) => void) => {
  tell(2);
  return nothing;
};

const Player = () => (
  <Example
    name="Player"
    about="The same for everything that plays. Only one plays at a time, and on a card it stops instead of pausing."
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
    <Example name="Small">
      <Small file={file} />
    </Example>
    {within && (
      <Example name="In a text">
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
      about="Extensions bring them, and each has the same looks. What a type has besides them comes after those."
    >
      <div className="of-types" onClickCapture={pick}>
        <Tabs
          label="File types"
          open={picked}
          tabs={types.map(({ id, name, icon }) => ({ id, name: SAMPLES[id]?.name ?? name, icon, href: hrefOf(id) }))}
        />
      </div>
      {sample && <OfType key={picked} sample={sample} />}
      {open && !sample && (
        <Example name={open.name} about="From an extension of this project. There is no example of it here.">
          <Icon name={open.icon} />
        </Example>
      )}
    </Topic>
  );
}
