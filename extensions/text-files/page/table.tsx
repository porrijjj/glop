/** Shows a table that is written as text, with its first row as the names of the columns. */
import { useMemo } from 'react';
import type { FileType } from '#page/for-extensions.ts';
import { Chunks } from './chunks.tsx';
import { readTable } from './read-table.ts';
import { readerOf, type WordsProps } from './reader.tsx';

/** In letters. Anything longer can be cut short, and is there in full when somebody points at it. */
const FITS = 12;

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

/** About how wide words are, in small letters. Drawing all of them to find out would take long. */
const widthOf = (words: string) =>
  words.length +
  0.4 * words.replaceAll(/[^A-Zmw@%\d]/gu, '').length -
  0.5 * words.replaceAll(/[^iljtfr.,;:'| ]/gu, '').length;

/** The widest words of each column, which say how wide it is, so nothing moves whichever rows are drawn. */
function widestOf(rows: readonly (readonly string[])[]): string[] {
  const widest: { words: string; width: number }[] = [];
  for (const row of rows)
    for (const [i, words] of row.entries()) {
      const { width } = (widest[i] ??= { words: '', width: 0 });
      // Those that are much shorter can't be wider
      if (words.length * 1.4 <= width) continue;
      const own = widthOf(words);
      if (own > width) widest[i] = { words, width: own };
    }
  return widest.map(({ words }) => words);
}

function Table({ text, name, small = false }: WordsProps) {
  const rows = useMemo(() => readTable(text), [text]);
  const widest = useMemo(() => widestOf(rows), [rows]);
  const [names = [], ...records] = rows;
  const cells = (row: readonly string[], role: 'cell' | 'columnheader') =>
    range(0, widest.length).map((i) => {
      const words = row[i] ?? '';
      return (
        <span key={i} role={role} title={words.length > FITS ? words : undefined} className="sheet-cell">
          {words}
        </span>
      );
    });
  return (
    <div
      role="table"
      aria-label={name}
      aria-rowcount={rows.length}
      style={{ gridTemplateColumns: `repeat(${widest.length}, auto)` }}
      className={small ? 'sheet sheet-small' : 'sheet'}
    >
      <div aria-hidden className="sheet-widths">
        {range(0, widest.length).map((i) => (
          <span key={i}>{widest[i]}</span>
        ))}
      </div>
      <div role="row" aria-rowindex={1} className="sheet-row sheet-names">
        {cells(names, 'columnheader')}
      </div>
      <Chunks
        count={records.length}
        plain={(from, to) => records.slice(from, to).map((row) => `${row.join('  ').replaceAll(/\s+/gu, ' ')}\n`)}
      >
        {(from, to) =>
          range(from, to).map((at) => (
            <div key={at} role="row" aria-rowindex={at + 2} className="sheet-row">
              {cells(records[at] ?? [], 'cell')}
            </div>
          ))
        }
      </Chunks>
    </div>
  );
}

export default readerOf(Table, { rows: true }) satisfies FileType;
