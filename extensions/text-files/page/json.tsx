/** Shows JSON neatly, with an arrow for everything that holds more. One with a mistake shows as it is written. */
import { useMemo, useState } from 'react';
import { Fold, type FileType, type Folds } from '#page/for-extensions.ts';
import type { Piece } from './kinds.ts';
import { Lines, type Line } from './lines.tsx';
import { readerOf, type Folded, type WordsProps } from './reader.tsx';
import { readJson, type JsonLine, type Mistake } from './read-json.ts';

const STEP = '  ';
/** Nobody can see further in, and what is in thousands of things would be mostly space. */
const DEEPEST = 100;

function Json({ text, small = false, folded }: WordsProps) {
  const { lines, mistake } = useMemo(() => readJson(text), [text]);
  // On a card it is only the start of one, which ends anywhere
  if (mistake && !(small && mistake.atEnd)) return <Written text={text} mistake={mistake} small={small} />;
  return <Neat key={text} lines={lines} small={small} folded={folded} />;
}

function Written({
  text,
  mistake: { number, says },
  small,
}: Pick<WordsProps, 'text'> & { mistake: Mistake; small: boolean }) {
  const lines = text.split('\n');
  return (
    <>
      {!small && <p className="json-mistake">{`Syntax error on line ${number}: ${says}.`}</p>}
      <Lines
        count={lines.length}
        last={lines.length}
        small={small}
        words={(at) => lines[at] ?? ''}
        line={(at) => ({ number: at + 1, pieces: [[lines[at] ?? '', 'plain']], wrong: at + 1 === number })}
      />
    </>
  );
}

interface NeatProps {
  lines: readonly JsonLine[];
  small: boolean;
  folded: Folded | undefined;
}

/** The lines that hold more, from this one up to that one. */
const foldsIn = (lines: readonly JsonLine[], from = 0, to = lines.length): number[] =>
  lines.slice(from, to).flatMap(({ end }, i) => (end === undefined ? [] : [from + i]));

/** Those that aren't in anything closed. */
function shownOf(lines: readonly JsonLine[], closed: ReadonlySet<number>): number[] {
  const shown: number[] = [];
  for (let at = 0; at < lines.length; at += 1) {
    shown.push(at);
    if (closed.has(at)) at = lines[at]?.end ?? at;
  }
  return shown;
}

function Neat({ lines, small, folded }: NeatProps) {
  const [closed, set] = useState<ReadonlySet<number>>(() => new Set(folded?.before));
  const shown = useMemo(() => shownOf(lines, closed), [lines, closed]);
  const fold = (at: number, open: boolean, which: Folds) => {
    const end = lines[at]?.end;
    const those = { this: () => [at], under: () => foldsIn(lines, at, end), all: () => foldsIn(lines) }[which]();
    const now = open ? closed.difference(new Set(those)) : closed.union(new Set(those));
    set(now);
    folded?.keep([...now]);
  };
  const piecesAt = (row: number): readonly Piece[] => {
    const at = shown[row] ?? 0;
    const line = lines[at];
    if (!line) return [];
    const { depth, pieces, end } = line;
    const rest: readonly Piece[] =
      closed.has(at) && end !== undefined ? [['…', 'comment'], ...(lines[end]?.pieces ?? [])] : [];
    return [[STEP.repeat(Math.min(depth, DEEPEST)), 'plain'], ...pieces, ...rest];
  };
  const lineAt = (row: number): Line => {
    const at = shown[row] ?? 0;
    const { number, end } = lines[at] ?? {};
    const before = lines[shown[row - 1] ?? 0]?.number;
    const open = !closed.has(at);
    return {
      pieces: piecesAt(row),
      // Several that are one line in the file have its number once
      number: row > 0 && number === before ? undefined : number,
      ...(end !== undefined && {
        arrow: <Fold name={`Line ${number ?? ''}`} open={open} onFold={(to, which) => fold(at, to, which)} />,
      }),
    };
  };
  const words = (row: number) =>
    piecesAt(row)
      .map(([letters]) => letters)
      .join('');
  return <Lines count={shown.length} last={lines.at(-1)?.number ?? 1} small={small} words={words} line={lineAt} />;
}

export default readerOf(Json, { rows: true }) satisfies FileType;
