/** Everything about a file that people read, for each type that has words. */
import { useEffect, useRef, useState, type ComponentProps, type ComponentType } from 'react';
import { z } from 'zod';
import {
  Loading,
  useFailed,
  useNear,
  type File,
  type FileType,
  type Full,
  type Given,
  type Markdown,
  type Names,
} from '#page/for-extensions.ts';
import { LARGEST, LARGEST_ROWS } from './largest.ts';
import { isTooLarge, useText } from './use-text.ts';

/** What somebody has closed in a text, to come back to. */
export interface Folded {
  readonly before: readonly number[];
  readonly keep: (closed: readonly number[]) => void;
}

export interface WordsProps {
  text: string;
  /** The name of the file, which says what kind of text it is. */
  name: string;
  /** On a card. */
  small?: boolean;
  /** Draws the files that the text names. Without it, it is only words. */
  within?: Within;
  /** Where it is open, and nowhere else. */
  folded?: Folded;
}
type Within = Pick<ComponentProps<typeof Markdown>, 'file' | 'files' | 'linkTo'>;
type Words = ComponentType<WordsProps>;

/** What a card has room for, in bytes and in letters. */
const FIRST = 4800;
const OPENING = 1200;

type Reader = Required<Pick<FileType, 'Small' | 'Inline'>> & Pick<FileType, 'useFull' | 'popup' | 'refuses'>;

/** `rows` is for one that is made of rows, which are as wide as they are, and of which many are quick to draw. */
export const readerOf = (Shown: Words, { rows = false } = {}): Reader => ({
  Small: (props) => <Opening {...props} Shown={Shown} />,
  Inline: (props) => <Part {...props} Shown={Shown} rows={rows} />,
  useFull: (given) => useReading(given, Shown, rows),
  ...(!rows && { popup: 'text' }),
  refuses: (file) => (isTooLarge(file, mostOf(rows)) ? 'Too large to show here' : undefined),
});

const mostOf = (rows: boolean) => (rows ? LARGEST_ROWS : LARGEST);

/** Its first lines, which fade away. */
function Opening({ file, load, broken, Shown }: ComponentProps<Reader['Small']> & { Shown: Words }) {
  const box = useRef<HTMLDivElement>(null);
  const { text, state } = useText(file, load, { near: useNear(box), most: FIRST });
  useFailed(state === 'damaged', broken);
  return (
    <div ref={box} inert aria-hidden className="text-start">
      {text !== undefined && <Shown small name={file.path} text={text.slice(0, OPENING)} />}
      <div className="text-fade" />
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

/** In another text, whose own files it doesn't bring along. */
function Part({ file, load, broken, Shown, rows }: ComponentProps<Reader['Inline']> & { Shown: Words; rows: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const { text, state } = useText(file, load, { near: useNear(box), largest: mostOf(rows) });
  useFailed(state === 'damaged', broken);
  return (
    <div ref={box} className={rows ? 'text-part text-part-rows' : 'text-part'}>
      {text !== undefined && <Shown name={file.path} text={text} />}
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

/** Draws the files that this one names. */
const withinOf = (file: File, { show, shelf, linkTo }: Names): Within => ({
  file: (path, words) => show(file, path, words),
  files: (all) => shelf(file, all),
  linkTo: (path) => linkTo(file, path),
});

type WrittenProps = ComponentProps<NonNullable<FileType['Document']>> & { Shown: Words };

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

const place = z.object({ top: z.number(), closed: z.array(z.number()).default([]) });
const START = { top: 0, closed: [] };

function useReading({ files, frame, before, load, ...names }: Given, Shown: Words, rows: boolean): Full {
  const [file] = files;
  const { text, state } = useText(file, load, { largest: mostOf(rows) });
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [last] = useState(() => place.safeParse(before).data ?? START);
  const now = useRef(last);
  const hasWords = text !== undefined;
  useEffect(() => {
    if (!box || !hasWords) return () => {};
    box.scrollTo({ top: now.current.top });
    // The box is gone already when somebody asks where it was
    const keep = () => (now.current = { ...now.current, top: box.scrollTop });
    box.addEventListener('scroll', keep, { passive: true });
    return () => box.removeEventListener('scroll', keep);
  }, [box, hasWords]);
  const [folded] = useState<Folded>(() => ({
    before: last.closed,
    keep: (closed) => (now.current = { ...now.current, closed: [...closed] }),
  }));
  const words = hasWords && <Shown name={file.path} text={text} within={withinOf(file, names)} folded={folded} />;
  const shows = rows ? (
    <div className="text-sheet">
      <div ref={setBox} className="text-rows">
        {words}
      </div>
    </div>
  ) : (
    <div ref={setBox} className="text-page">
      <div className="text-column">{words}</div>
    </div>
  );
  return { view: frame([{ state, shows }]), seen: () => now.current };
}
