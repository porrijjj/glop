/** Lines of code with their numbers. */
import { createElement, Fragment, type ReactNode } from 'react';
import { Chunks } from './chunks.tsx';
import type { Piece } from './kinds.ts';

export interface Line {
  pieces: readonly Piece[];
  /** The number before it, if it has one. */
  number?: number | undefined;
  /** What stands between that and its words. */
  arrow?: ReactNode;
  /** Something is wrong in it. */
  wrong?: boolean;
}

interface Props {
  count: number;
  /** A line as plain words, for all that nobody sees yet. */
  words: (at: number) => string;
  line: (at: number) => Line;
  /** On a card, where it has no numbers. */
  small: boolean;
  /** The highest number. */
  last: number;
}

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const beside = (at: number) => ({ ['--at' as string]: at });

const letters = ([words, kind]: Piece) => (kind === 'plain' ? words : <span className={`code-${kind}`}>{words}</span>);

/** What a line says never changes under it, so its pieces need no names. */
const Words = ({ pieces }: Pick<Line, 'pieces'>) => createElement(Fragment, null, ...pieces.map(letters));

export function Lines({ count, words, line, small, last }: Props) {
  const written = (from: number, to: number) =>
    range(from, to)
      .map((at) => `${words(at)}\n`)
      .join('');
  return (
    <div style={{ ['--digits' as string]: String(last).length }} className={`code ${small ? 'code-small' : ''}`}>
      <Chunks count={count} plain={(from, to) => <code className="code-words">{written(from, to)}</code>}>
        {(from, to) => <Drawn from={from} lines={range(from, to).map(line)} small={small} />}
      </Chunks>
    </div>
  );
}

function Drawn({ from, lines, small }: { from: number; lines: readonly Line[]; small: boolean }) {
  const all = range(0, lines.length).flatMap((at) => ({ at, row: from + at, line: lines[at] }));
  return (
    <>
      {all.map(
        ({ at, row, line }) => line?.wrong === true && <span key={row} style={beside(at)} className="code-wrong" />,
      )}
      {!small && (
        <span className="code-side">
          <span aria-hidden className="code-numbers">
            {lines.map(({ number = '' }) => `${number}\n`).join('')}
          </span>
          {all.map(
            ({ at, row, line }) =>
              line?.arrow !== undefined && (
                <span key={row} style={beside(at)} className="code-arrow">
                  {line.arrow}
                </span>
              ),
          )}
        </span>
      )}
      <code className="code-words">
        {all.map(({ row, line }) => (
          <Fragment key={row}>
            {line && <Words pieces={line.pieces} />}
            {'\n'}
          </Fragment>
        ))}
      </code>
    </>
  );
}
