/** Shows code as it is written, in color. */
import { useMemo } from 'react';
import type { FileType } from '#page/for-extensions.ts';
import { Lines } from './lines.tsx';
import { readerOf, type WordsProps } from './reader.tsx';
import { cut, useColors } from './use-colors.ts';

function Code({ text, name, small = false }: WordsProps) {
  const lines = useMemo(() => text.replace(/\n$/u, '').split('\n'), [text]);
  const colors = useColors(name, text);
  return (
    <Lines
      count={lines.length}
      last={lines.length}
      small={small}
      words={(at) => lines[at] ?? ''}
      line={(at) => ({ number: at + 1, pieces: cut(lines[at] ?? '', colors[at]) })}
    />
  );
}

export default readerOf(Code, { rows: true }) satisfies FileType;
