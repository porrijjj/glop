/**
 * What somebody set or wrote that belongs to no project, wherever that is kept. Each of these stands alone, so nothing has to
 * be saved together.
 */
import type { Readable } from 'node:stream';
import type { OpenFile } from './open-file.ts';

/** Texts, each by a name such as `you`. */
interface Texts {
  /** None while nobody has saved one. */
  readonly text: (name: string) => Promise<string | undefined>;
  /** Another number after each change, also when it says the same again. */
  readonly changed: (name: string) => Promise<number>;
  /**
   * Saves what `work` makes of what it says then, as a whole or not at all. That fails when nobody can read it. Nobody else changes it meanwhile, in no other program
   * either. Those that one program asks for come one after the other, so the last one stays.
   */
  readonly change: (name: string, work: (before: Promise<string | undefined>) => Promise<string>) => Promise<void>;
  /** Where it is, for whoever has to correct it. */
  readonly called: (name: string) => string;
}

export interface Coming {
  readonly name: string;
  readonly content: Readable;
  /** How many bytes it can have. */
  readonly most: number;
}

/**
 * The files that somebody adds to what they write, until it is sent. The page has no path of them, so each is copied here
 * first. From here the comment gets its copy.
 */
interface Unsent {
  /** Keeps one under an ID that none has. Gives whether all of it is there now. */
  readonly keepUnsent: (id: string, coming: Coming) => Promise<boolean>;
  /** The full path on this computer of each that is still there, for the comment that gets it. */
  readonly unsent: (ids: readonly string[]) => Promise<ReadonlyMap<string, string>>;
  /** Null when nobody can open it. */
  readonly openUnsent: (id: string) => Promise<OpenFile | null>;
  /**
   * Forgets those that were in no draft for a day. `used` are the IDs of those in one, and `left` of those that are in none from
   * now on.
   */
  readonly forgetUnsent: (used: ReadonlySet<string>, left: ReadonlySet<string>) => Promise<void>;
}

export interface Keeps extends Texts, Unsent {}
