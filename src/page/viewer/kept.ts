/** What the page remembers of the place a file is in, until somebody closes the window. */
export interface Kept {
  /** Which side bar is open. */
  readonly side: string | undefined;
  readonly turnTo: (side?: string) => void;
  /** How much room it has there, beside the file or below it. */
  readonly room: Room | undefined;
  readonly keepRoom: (room: Room) => void;
  /** Whether files of a type start over at their end, by its ID, for those where somebody chose. */
  readonly repeats: Readonly<Record<string, boolean>> | undefined;
  readonly keepRepeats: (repeats: Readonly<Record<string, boolean>>) => void;
  /** What somebody chose for all files of a type, by its ID. Only that type knows the form. */
  readonly choices: Readonly<Record<string, unknown>> | undefined;
  readonly keepChoices: (choices: Readonly<Record<string, unknown>>) => void;
  /** The record whose file it is compared with. */
  readonly against: string | undefined;
  readonly compareWith: (record?: string) => void;
  readonly comparison: Comparison | undefined;
  readonly keepComparison: (comparison: Comparison) => void;
  /** What somebody saw of the file alone, of two that are seen as one, and of each of two that can't be. */
  readonly sights: Readonly<Record<'alone' | 'both' | 'first' | 'second', Sight>>;
}

/** In pixels. Without one it has the usual room. */
export interface Room {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
}

/** How two files are compared, and how far across the change from one to the other is, from 0 to 100. */
interface Comparison {
  readonly way?: string | undefined;
  readonly cut?: number | undefined;
}

export interface Sight {
  /** What somebody saw when they left it. Only its type knows the form. */
  readonly before: unknown;
  /** Asks for that once they leave. Gives back how to stop. */
  readonly whenLeft: (seen: () => unknown) => () => void;
}
