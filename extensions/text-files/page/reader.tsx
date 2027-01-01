/** Everything about a file that people read, for each type that has words. */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type RefObject,
} from 'react';
import { z } from 'zod';
import {
  Loading,
  useFailed,
  useNear,
  type Cover,
  type File,
  type FileType,
  type Full,
  type Given,
  type Markdown,
  type Names,
} from '#page/for-extensions.ts';
import { LARGEST, LARGEST_ROWS } from './largest.ts';
import { useColors, type Sight, type Words } from './use-colors.ts';
import { isTooLarge, useText } from './use-text.ts';

/** What somebody has closed in a text, to come back to. */
export interface Folded {
  readonly before: readonly number[];
  readonly keep: (closed: readonly number[]) => void;
}

export interface WordsProps {
  text: string;
  /** Those of its lines, for one that has some. */
  colors?: Words['colors'];
  /** The name of the file, which says what kind of text it is. */
  name: string;
  /** On a card. */
  small?: boolean;
  /** Draws the files that the text names. Without it, it is only words. */
  within?: Within;
  /** Where it is open, and nowhere else. */
  folded?: Folded;
}
type Within = Pick<ComponentProps<typeof Markdown>, 'file' | 'files' | 'linkTo' | 'record'>;
type Shown = ComponentType<WordsProps>;

/** What a card has room for, in bytes and in letters. */
const FIRST = 4800;
const OPENING = 1200;

type Reader = Required<Pick<FileType, 'Small' | 'Inline'>> & Pick<FileType, 'useFull' | 'popup' | 'refuses'>;

interface Kind {
  /** For one that is made of rows, which are as wide as they are, and of which many are quick to draw. */
  rows?: boolean;
  /** For one that has colors. Nothing of it shows without them, unless it turns out that there are none. */
  colored?: boolean;
}
type Drawing = Required<Kind> & { Shown: Shown };

export const readerOf = (Shown: Shown, { rows = false, colored = false }: Kind = {}): Reader => ({
  Small: (props) => <Opening {...props} {...{ Shown, rows, colored }} />,
  Inline: (props) => <Part {...props} {...{ Shown, rows, colored }} />,
  useFull: (given) => useReading(given, { Shown, rows, colored }),
  ...(!rows && { popup: 'text' }),
  refuses: (file) => (isTooLarge(file, mostOf(rows)) ? 'Too large to preview' : undefined),
});

/** The words of a file with all that belongs to them, or only so many letters of it. It is there once all of that is. */
function useBrought(
  { colored }: Drawing,
  {
    file,
    load,
    letters,
    now,
    ...how
  }: Pick<Given, 'load'> & { file: Cover; letters?: number; now?: RefObject<Sight> } & Parameters<typeof useText>[2],
) {
  const { text: all, state } = useText(file, load, how);
  const text = letters === undefined ? all : all?.slice(0, letters);
  const words = useColors(file.path, text, colored, now);
  return { words, state: state === 'there' && words?.text !== text ? COMING : state };
}
const COMING = {};

const mostOf = (rows: boolean) => (rows ? LARGEST_ROWS : LARGEST);

/** Its first lines, which fade away. */
function Opening({ file, load, broken, ...drawing }: ComponentProps<Reader['Small']> & Drawing) {
  const { Shown } = drawing;
  const box = useRef<HTMLDivElement>(null);
  const { words, state } = useBrought(drawing, { file, load, near: useNear(box), most: FIRST, letters: OPENING });
  useFailed(state === 'damaged', broken);
  return (
    <div ref={box} inert aria-hidden className="text-start">
      {words && <Shown small name={file.path} {...words} />}
      <div className="text-fade" />
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

/** In another text, whose own files it doesn't bring along. */
function Part({ file, load, broken, ...drawing }: ComponentProps<Reader['Inline']> & Drawing) {
  const { Shown, rows } = drawing;
  const box = useRef<HTMLDivElement>(null);
  const { words, state } = useBrought(drawing, { file, load, near: useNear(box), largest: mostOf(rows) });
  useFailed(state === 'damaged', broken);
  return (
    <div ref={box} className={rows ? 'text-part text-part-rows' : 'text-part'}>
      {words && <Shown name={file.path} {...words} />}
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

/** Draws the files that this one names. */
const withinOf = (file: File, { show, shelf, linkTo, record }: Names): Within => ({
  file: (path, words) => show(file, path, words),
  files: (all) => shelf(file, all),
  linkTo: (path) => linkTo(file, path),
  ...(record && { record: (to: string) => record(file, to) }),
});

type WrittenProps = ComponentProps<NonNullable<FileType['Document']>> & { Shown: Shown };

/** All of it, with the files it names. */
export function Written({ file, load, broken, Shown, ...names }: WrittenProps) {
  const { text, state } = useText(file, load, {});
  useFailed(state === 'damaged', broken);
  return (
    <div className="text-written">
      {text !== undefined && <Shown name={file.path} text={text} within={withinOf(file, names)} />}
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

const place = z.object({
  top: z.number(),
  /** How much of it is above the lower edge of what is in sight, from 0 to 1. */
  share: z.number().default(0),
  closed: z.array(z.number()).default([]),
});
const START = { top: 0, share: 0, closed: [] };

/** Puts what it stands in back to where that was. It comes before the words, so their rows find out what is in sight there. */
function Back({ to }: { to: RefObject<{ top: number }> }) {
  const here = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    here.current?.parentElement?.scrollTo({ top: to.current.top });
  }, [to]);
  return <span ref={here} hidden />;
}

function useReading({ files, frame, before, load, ...names }: Given, drawing: Drawing): Full {
  const { Shown, rows } = drawing;
  const [file] = files;
  const [last] = useState(() => place.safeParse(before).data ?? START);
  const now = useRef(last);
  const { words: own, state } = useBrought(drawing, { file, load, largest: mostOf(rows), now });
  const [box, setBox] = useState<HTMLElement | null>(null);
  const hasWords = own !== undefined;
  useEffect(() => {
    if (!box || !hasWords) return () => {};
    // The box is gone already when somebody asks where it was
    const keep = () => {
      const { scrollTop: top, clientHeight, scrollHeight } = box;
      now.current = { ...now.current, top, share: (top + clientHeight) / scrollHeight };
    };
    box.addEventListener('scroll', keep, { passive: true });
    return () => box.removeEventListener('scroll', keep);
  }, [box, hasWords]);
  const [folded] = useState<Folded>(() => ({
    before: last.closed,
    keep: (closed) => (now.current = { ...now.current, closed: [...closed] }),
  }));
  const back = own && <Back to={now} />;
  const words = own && <Shown name={file.path} {...own} within={withinOf(file, names)} folded={folded} />;
  const shows = rows ? (
    <div className="text-sheet">
      <div ref={setBox} className="text-rows">
        {back}
        {words}
      </div>
    </div>
  ) : (
    <div ref={setBox} className="text-page">
      {back}
      <div className="text-column">{words}</div>
    </div>
  );
  return { view: frame([{ state, shows }]), seen: () => now.current };
}
