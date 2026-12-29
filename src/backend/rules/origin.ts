/** What went into a file, or a tool that made it. With a path it is another file of the same list. */
export interface Origin {
  readonly name?: string;
  readonly link?: string;
  readonly path?: string;
  readonly author?: string;
  readonly version?: string;
  /** Whether it was edited before it went into the file. */
  readonly changed?: boolean;
  /** The page it was really downloaded from, when that isn't the author's own. */
  readonly via?: string;
  readonly note?: string;
  readonly license?: {
    readonly name: string;
    readonly link?: string;
    readonly copy?: string;
    readonly credit?: string;
  };
}
