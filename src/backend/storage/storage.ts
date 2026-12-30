/**
 * Where the files of a project are, whatever keeps them. Every answer can take a while, so nobody counts on having one at once.
 * Whoever asks for many asks for some at a time, and what somebody waits for first.
 */
import type { Mark, Portion } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';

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

/** Why nobody can read a file now, as a code such as `EBUSY`. `ENOENT` is one that is gone. */
export interface NotRead {
  readonly code: string;
}

/** What is at some places now. */
export interface Now {
  /** Every file of Glopper there and in the folders that came, with its mark as `list` says it. */
  readonly files: ReadonlyMap<string, Mark>;
  /** The places where whatever somebody saw before is gone, unless it is in `files`. */
  readonly gone: ReadonlySet<string>;
}

export interface Storage {
  /**
   * Every file of Glopper with its mark, or only those in these folders, some at a time and in no order. An event only says
   * that it never changes, as `NEVER_CHANGES` explains.
   */
  readonly list: (folders?: readonly string[]) => AsyncIterable<Portion>;
  /** The real marks, also of events. What is gone, or nobody can ask for right now, has none. */
  readonly marks: (places: readonly string[]) => Promise<ReadonlyMap<string, Mark>>;
  /** The names of all that is right in each of these folders. One that is none, or that nobody may look into, isn't there. */
  readonly inside: (folders: readonly string[]) => Promise<ReadonlyMap<string, readonly string[]>>;
  /** None when only `list` can tell. */
  readonly now: (names: Names) => Promise<Now | undefined>;
  /** What is in each of these files. */
  readonly texts: (places: readonly string[]) => Promise<ReadonlyMap<string, string | NotRead>>;
  /** What `list` would leave out of what came at these places. */
  readonly left: (names: Names) => Promise<readonly string[]>;
  /** Tells what changes from then on. Fails where nobody can tell. */
  readonly listen: (listener: Listener) => Promise<Listening>;
}
