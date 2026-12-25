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
  /** What somebody saw of the file when they left it. Only its type knows the form. */
  readonly before: unknown;
  /** Asks for that once they leave. Gives back how to stop. */
  readonly whenLeft: (seen: () => unknown) => () => void;
}

/** In pixels. Without one it has the usual room. */
export interface Room {
  readonly width?: number | undefined;
  readonly height?: number | undefined;
}
