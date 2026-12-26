/**
 * Rows of the same height, however many there are. Those that nobody has come near are only plain words, so a browser still
 * finds and copies them and a long file is there at once.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNear } from '#page/for-extensions.ts';

/** How many rows come and go together. */
const ROWS = 100;

interface Drawing {
  /** The words of these rows, one row in a line. */
  plain: (from: number, to: number) => ReactNode;
  children: (from: number, to: number) => ReactNode;
}
interface Props extends Drawing {
  count: number;
}

export const Chunks = ({ count, ...drawing }: Props) =>
  Array.from({ length: Math.ceil(count / ROWS) }, (_, i) => (
    <Chunk key={i} {...drawing} from={i * ROWS} to={Math.min(count, (i + 1) * ROWS)} />
  ));

interface ChunkProps extends Drawing {
  from: number;
  to: number;
}

function isInSight(box: Element): boolean {
  const { top, bottom } = box.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
}

function Chunk({ from, to, plain, children }: ChunkProps) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box);
  // It stays, since somebody may have selected something in it
  const [seen, setSeen] = useState(false);
  if (near && !seen) setSeen(true);
  // `useNear` only knows after it was drawn once, which is too late for those in sight
  useLayoutEffect(() => {
    if (box.current && isInSight(box.current)) setSeen(true);
  }, []);
  return (
    <div ref={box} style={{ ['--rows' as string]: to - from }} className={seen ? 'rows' : 'rows rows-far'}>
      {seen ? children(from, to) : plain(from, to)}
    </div>
  );
}
