/**
 * Where the files of a project are, whatever keeps them. Every answer can take a while, so nobody counts on having one at once.
 * Whoever asks for many asks for some at a time, and what somebody waits for first.
 */
import type { Mark } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import type { NotRead } from '#backend/files/shut.ts';
import type { Asks } from '#backend/files/asked-for.ts';
import type { Line } from '#backend/files/turn.ts';

export type { NotRead } from '#backend/files/shut.ts';

/** Whoever hears what changes. It only says where to look, never that nothing else changed. */
export interface Listener {
  /** Something changed at a place. `isMoved` is whether it came, went or got another name. */
  readonly onNews: (place: string, isMoved: boolean) => void;
  /** More changed than that, and nobody knows what. */
  readonly onLost: () => void;
  /** Nobody says anything more, such as when a drive is gone. */
  readonly onOver: () => void;
}

export interface Listening {
  /** Whether everything that changed until now was told once this is over. Nobody knows when it says no. */
  readonly isUpToDate: () => Promise<boolean>;
  /** Whether there is another project in the same place by now, since what is told still goes on about the one there was. */
  readonly isElsewhere: () => Promise<boolean>;
  readonly close: () => void;
}

/** What is at some places now. */
export interface Now {
  /** Every file of Glopper there and in the folders that came, with its mark as `list` says it. */
  readonly files: ReadonlyMap<string, Mark>;
  /** The places where whatever somebody saw before is gone, unless it is in `files`. */
  readonly gone: ReadonlySet<string>;
  /** Those of the files that all records share that nobody can read, as `list` says it. Then only that can tell what changed. */
  readonly shut: ReadonlyMap<string, string>;
}

/** An open file. It stays the same one until somebody closes it, whatever lies in its place meanwhile. */
export interface OpenFile {
  readonly mark: Mark;
  /** What is in it from one byte to another, both included. Whoever stops halfway only has to close the file. */
  readonly part: (from: number, to: number) => AsyncIterable<Buffer>;
  /** Everybody has to, also when something went wrong. Until then nobody can put another file in its place on some systems. */
  readonly close: () => Promise<void>;
}

export interface Storage extends Asks {
  /** The real marks, also of events. What is gone, or nobody can ask for right now, has none. */
  readonly marks: (places: readonly string[]) => Promise<ReadonlyMap<string, Mark>>;
  /** None when only `list` can tell. */
  readonly now: (names: Names) => Promise<Now | undefined>;
  /** What is in each of these files. */
  readonly texts: (places: readonly string[]) => Promise<ReadonlyMap<string, string | NotRead>>;
  /**
   * The marks of files that records list, which can be any in the project. What is gone, isn't a file or lies outside of the
   * project has none.
   */
  readonly listed: (places: readonly string[]) => Promise<ReadonlyMap<string, Mark | NotRead>>;
  /**
   * Reads one that `listed` has a mark of, however large it is. The first piece has at least 8000 bytes, or all there are, and
   * each is only there until `onPiece` is done with it. Says why when nobody can read all of it.
   */
  readonly read: (place: string, onPiece: (piece: Buffer) => void) => Promise<NotRead | undefined>;
  /** Opens one that `listed` has a mark of, for whoever only wants parts of it. */
  readonly open: (place: string) => Promise<OpenFile | NotRead>;
  /** The marks of all files in these folders that aren't ones of Glopper. One that nobody can ask for right now is left out. */
  readonly within: (folders: readonly string[]) => Promise<ReadonlyMap<string, Mark>>;
  /** What `list` would leave out of what came at these places. */
  readonly left: (names: Names) => Promise<readonly string[]>;
  /** A place in line for whoever wants to change the project. */
  readonly line: () => Line;
  /**
   * Undoes what a program left halfway when it was stopped, so that nobody ever sees half of a change. While another program
   * is in the middle of one, the project is busy.
   */
  readonly settle: () => Promise<void>;
  /** The same, and then how often a Glopper was done with a change. While it stays the same, none has changed anything. */
  readonly changes: () => Promise<number>;
  /** Whether something else changes many files at once right now, such as Git when it switches branches. Then half of them can be old. */
  readonly isChanging: () => Promise<boolean>;
  /** Tells what changes from then on. Fails where nobody can tell. */
  readonly listen: (listener: Listener) => Promise<Listening>;
}
