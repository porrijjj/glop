import type { Mark } from './look.ts';

/** An open file. It stays the same one until somebody closes it, whatever lies in its place meanwhile. */
export interface OpenFile {
  readonly mark: Mark;
  /** What is in it from one byte to another, both included. Whoever stops halfway only has to close the file. */
  readonly part: (from: number, to: number) => AsyncIterable<Buffer>;
  /** Everybody has to, also when something went wrong. Until then nobody can put another file in its place on some systems. */
  readonly close: () => Promise<void>;
}
