/** A section for each type of file, all with the same layout. What the project has no example for has its section too. */
import { PlayButton, TimeBar, type File } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small, useFileTypes, Within } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

type OpenProps = Parameters<typeof Open>[0];
interface Sample extends Pick<OpenProps, 'comments'> {
  about: string;
  file: File;
  /** What only this type has. */
  more?: readonly (OpenProps & { name: string; says: string })[];
}

const SAMPLES: Readonly<Record<string, Sample>> = {
  image: {
    about: 'PNG, JPEG, WebP, AVIF, SVG, and GIF. Comments point at a spot or an area.',
    file: FILES.boat,
    comments: [
      { who: 'theo', text: 'Make the bow a little higher.', spot: { box: [0.05, 0.66, 0.2, 0.24] } },
      { who: 'iris', text: 'The mast stands right here.', spot: { box: [0.32, 0.3, 0, 0] } },
    ],
    more: [{ name: 'One that moves', says: 'A GIF. On a card it moves while you point at it.', file: FILES.flap }],
  },
  model: {
    about: 'GLB. Drag to turn it and scroll to zoom. Comments point at a place on its surface.',
    file: FILES.glowcap,
    more: [
      {
        name: 'Display options',
        says: 'How all models are drawn, and which objects of this one show.',
        file: FILES.glowcap,
        side: 'options',
      },
      { name: 'One that moves', says: 'It plays like a video, with a menu for its animations.', file: FILES.gullModel },
      {
        name: 'Compared',
        says: 'Both turn together.',
        file: FILES.glowcap,
        other: { own: 'Glowcap', name: 'Tall glowcap', file: FILES.glowcapTall, way: 'beside' },
      },
    ],
  },
  sound: {
    about: 'WAV, MP3, OGG, FLAC, and M4A. Comments point at a moment or a stretch.',
    file: FILES.crate,
    comments: [
      { who: 'theo', text: 'The first hit is right.', spot: { time: 0.02 } },
      { who: 'iris', text: 'The rattle is too long.', spot: { time: 0.6, until: 1.1 } },
    ],
  },
  video: {
    about: 'MP4, WebM, and MOV. Comments point at a moment, and at a spot in the picture too.',
    file: FILES.turn,
    comments: [
      { who: 'iris', text: 'The stripe is hard to see from this side.', spot: { time: 1, box: [0.3, 0.4, 0.2, 0.15] } },
    ],
  },
  markdown: { about: 'Markdown documents, with the files they name between their words.', file: FILES.notes },
  text: { about: 'Plain text, as it is written.', file: FILES.sizes },
  code: { about: 'Source code, in the colors of its language and with line numbers.', file: FILES.stackPy },
  json: { about: 'JSON, whose parts open and close.', file: FILES.stackJson },
  table: { about: 'CSV and TSV, as a table.', file: FILES.planks },
};

const nothing = () => {};
const still = (tell: (at: number) => void) => {
  tell(2);
  return nothing;
};
function Player() {
  return (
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
}

const PLAYS = 'sound';

export default function Types() {
  return useFileTypes().map(({ id, name }) => {
    const sample = SAMPLES[id];
    if (!sample) {
      return (
        <Topic key={id} name={name} about="From an extension of this project. There is no example of it here.">
          {null}
        </Topic>
      );
    }
    const { about, file, comments, more = [] } = sample;
    return (
      <Topic key={id} name={id === 'markdown' ? 'Markdown' : name} about={about}>
        <Example name="Small">
          <Small file={file} />
        </Example>
        <Example name="In a text">
          <Within file={file} />
        </Example>
        <Example name="Full" wide>
          <Open file={file} {...(comments && { comments, side: 'comments' })} />
        </Example>
        {id === PLAYS && <Player />}
        {more.map(({ name: own, says, ...open }) => (
          <Example key={own} name={own} about={says} wide>
            <Open {...open} />
          </Example>
        ))}
      </Topic>
    );
  });
}
