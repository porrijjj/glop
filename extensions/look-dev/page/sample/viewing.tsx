/** How files stand in the examples. What somebody does with one is remembered only while the tab is open. */
import { useEffect, useState, type ReactNode } from 'react';
import {
  type Alike,
  Cover,
  type File,
  file as shape,
  filesOf,
  FileTile,
  InText,
  type Kept,
  load,
  useForViewer,
  useLookOfType,
  useShown,
  Viewer,
  useProject,
} from '#page/for-pieces.ts';
import { Captioned, HERE, Soon } from '#extensions/look-dev/page/topic.tsx';
import { saidOf, useTalk } from './comments.tsx';
import { names } from './records.ts';

const FRESH = { before: undefined, whenLeft: () => () => {} };
const SIGHTS = { alone: FRESH, both: FRESH, first: FRESH, second: FRESH };

type Start = Pick<Kept, 'side' | 'against' | 'comparison'>;

function useKept(start: Partial<Start>): Kept {
  const [side, turnTo] = useState(start.side);
  const [room, keepRoom] = useState<Kept['room']>();
  const [repeats, keepRepeats] = useState<Kept['repeats']>();
  const [choices, keepChoices] = useState<Kept['choices']>();
  const [against, compareWith] = useState(start.against);
  const [comparison, keepComparison] = useState(start.comparison);
  return {
    side,
    turnTo,
    room,
    keepRoom,
    repeats,
    keepRepeats,
    choices,
    keepChoices,
    against,
    compareWith,
    comparison,
    keepComparison,
    sights: SIGHTS,
  };
}

export interface OpenProps {
  file: File;
  comments?: Parameters<typeof saidOf>[1];
  /** The side bar that is open at first, as the viewer calls it. */
  side?: string;
  /** Another one that it is compared with at first. */
  other?: { name: string; own: string; file: File; way: string };
}

/** Everything the viewer is handed for one file. */
export function useOpen({ file, comments = [], side, other }: OpenProps) {
  const kept = useKept({ side, against: other && 'other', comparison: other && { way: other.way } });
  const talk = useTalk(file, saidOf(file, comments));
  const given = useForViewer(useShown()(names));
  const alike: Alike | undefined = other && {
    own: other.own,
    others: [{ id: 'other', name: other.name, file: other.file }],
  };
  return { ...given, files: filesOf(file, alike, kept.against), kept, talk, alike };
}

const Opened = (props: OpenProps) => <Viewer {...useOpen(props)} framed />;

/** A file in the viewer between other things, as one that a review shows. */
export const Open = (props: OpenProps) => (
  <Soon size="file">
    <Opened {...props} />
  </Soon>
);

/** With the small picture that its type draws. Usually Glopper keeps that one beside the file. */
function useDrawn(file: File): File {
  const { look } = useLookOfType(file.type);
  const [picture, setPicture] = useState<string>();
  useEffect(() => {
    if (!look?.draw || file.preview !== null || file.state) return () => {};
    const gone = new AbortController();
    let made: string | undefined;
    const show = (drawn: Blob | undefined) => {
      if (!drawn || gone.signal.aborted) return;
      made = URL.createObjectURL(drawn);
      setPicture(made);
    };
    look.draw(file, { load, signal: gone.signal }).then(show, () => {}); // then its icon stays
    return () => {
      gone.abort();
      if (made !== undefined) URL.revokeObjectURL(made);
    };
  }, [file, look]);
  return picture === undefined ? file : { ...file, preview: shape.shape.preview.parse(picture) };
}

/** What it does in each of its small places, where that isn't the same. */
export interface SmallSays {
  card?: string;
  tile?: string;
  row?: string;
}
type PlaceName = keyof SmallSays;

/** The three small places a file has, with whatever stands in them. */
export const InSmall = ({ draw, says }: { draw: (place: PlaceName) => ReactNode; says?: SmallSays | undefined }) => (
  <Captioned
    of={[
      ['Card', <Frame key="card">{draw('card')}</Frame>, says?.card],
      ['Tile', <Frame key="tile">{draw('tile')}</Frame>, says?.tile],
      [
        'Row',
        <div key="row" className="small-picture">
          {draw('row')}
        </div>,
        says?.row,
      ],
    ]}
  />
);
const Frame = ({ children }: { children: ReactNode }) => <div className="framed-picture">{children}</div>;

/** On a card, on a tile and at the start of a row. */
export function Small({ file, says }: { file: File; says?: SmallSays | undefined }) {
  const drawn = useDrawn(file);
  return (
    <InSmall
      draw={(place) => <Cover file={drawn} place={place} {...(place !== 'row' && { href: HERE })} />}
      says={says}
    />
  );
}

/** On a shelf, with a name that says what it is an example of. */
export const OnShelf = ({ file, name }: { file: File; name: string }) => (
  <FileTile file={useDrawn(file)} name={name} href={HERE} />
);

/** As a part of a text. */
export const Within = ({ file }: { file: File }) => (
  <Soon size="text">
    <InText shown={useShown()(names)} files={[file]} />
  </Soon>
);

export const useFileTypes = () => useProject().setup.fileTypes;
