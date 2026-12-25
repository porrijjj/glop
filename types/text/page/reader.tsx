/** Everything about a file that people read, for each type that has words. */
import { useEffect, useRef, useState, type ComponentProps, type ComponentType } from 'react';
import { z } from 'zod';
import type { Cover } from '#calls/shapes/files.ts';
import { Absent } from '#page/pieces/absent.tsx';
import { useFailed } from '#page/pieces/again.ts';
import type { FileType, Full, Given } from '#page/pieces/file-type.ts';
import { Loading } from '#page/pieces/loading.tsx';
import type { Markdown } from '#page/pieces/markdown.tsx';
import { useNear } from '#page/pieces/near.ts';
import { isTooLarge, useText } from './use-text.ts';

interface WordsProps {
  text: string;
  /** On a card. */
  small?: boolean;
  /** Draws the files that the text names. Without it, it is only words. */
  within?: Within;
}
type Within = Pick<ComponentProps<typeof Markdown>, 'file' | 'files' | 'linkTo'>;
type Words = ComponentType<WordsProps>;

/** What a card has room for, in bytes and in letters. */
const FIRST = 4800;
const OPENING = 1200;

type Reader = Required<Pick<FileType, 'Small' | 'Inline'>> & Pick<FileType, 'useFull' | 'popup'>;

export const readerOf = (Shown: Words): Reader => ({
  Small: (props) => <Opening {...props} Shown={Shown} />,
  Inline: (props) => <Part {...props} Shown={Shown} />,
  useFull: (given) => useReading(given, Shown),
  popup: 'text',
});

/** Its first lines, which fade away. */
function Opening({ file, load, broken, Shown }: ComponentProps<Reader['Small']> & { Shown: Words }) {
  const box = useRef<HTMLDivElement>(null);
  const { text, state } = useText(file, load, { near: useNear(box), most: FIRST });
  useFailed(state === 'damaged', broken);
  if (isTooLarge(file)) return <TooLarge file={file} />;
  return (
    <div ref={box} inert aria-hidden className="relative size-full overflow-hidden bg-sunk px-4 py-3 text-1">
      {text !== undefined && <Shown small text={text.slice(0, OPENING)} />}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-sunk" />
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

const TooLarge = ({ file }: { file: Cover }) => <Absent says="Too large to show here" name={file.name} />;

/** In another text, whose own files it doesn't bring along. */
function Part({ file, load, broken, Shown }: ComponentProps<Reader['Inline']> & { Shown: Words }) {
  const box = useRef<HTMLDivElement>(null);
  const { text, state } = useText(file, load, { near: useNear(box) });
  useFailed(state === 'damaged', broken);
  if (isTooLarge(file)) return <TooLarge file={file} />;
  return (
    <div ref={box} className="relative rounded-2 bg-sunk px-3 py-2 text-2">
      {text !== undefined && <Shown text={text} />}
      <Loading loading={state !== 'there'} icon="text" small />
    </div>
  );
}

const place = z.object({ top: z.number() });

function useReading({ files, frame, before, load, show, shelf, linkTo }: Given, Shown: Words): Full {
  const [file] = files;
  const { text, state } = useText(file, load, {});
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [{ top: last }] = useState(() => place.safeParse(before).data ?? { top: 0 });
  const top = useRef(last);
  const hasWords = text !== undefined;
  useEffect(() => {
    if (!box || !hasWords) return () => {};
    box.scrollTo({ top: top.current });
    // The box is gone already when somebody asks where it was
    const keep = () => (top.current = box.scrollTop);
    box.addEventListener('scroll', keep, { passive: true });
    return () => box.removeEventListener('scroll', keep);
  }, [box, hasWords]);
  const within: Within = {
    file: (path, words) => show(file, path, words),
    files: (all) => shelf(file, all),
    linkTo: (path) => linkTo(file, path),
  };
  const shows = isTooLarge(file) ? (
    <TooLarge file={file} />
  ) : (
    <div ref={setBox} className="below-name size-full overflow-y-auto overscroll-contain bg-raised px-side pb-5 text-4">
      <div className="mx-auto max-w-column">{hasWords && <Shown text={text} within={within} />}</div>
    </div>
  );
  return { view: frame([{ state, shows }]), seen: () => ({ top: top.current }) };
}
