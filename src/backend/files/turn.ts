/** What a change needs of whatever keeps the files of its project, besides what it asks. */
import type { Copy, Write } from './write.ts';

/**
 * While somebody has it, nobody else can change the project. It ends by itself when a program ends, also when that is stopped
 * in the middle.
 *
 * It is not for waiting inside for anything but the storage, so whatever takes long, such as looking at a large file, comes
 * before.
 */
export interface Turn {
  /** How often others were done with a change before. */
  readonly changes: number;
  /** Undoes what a program left halfway when it was stopped. Says whether there was any. */
  readonly settle: () => Promise<boolean>;
  /**
   * Saves all of these or none, and nobody ever sees half of them. It refuses when a file isn't as a write says it was before,
   * also when somebody changed it only while this went on.
   */
  readonly save: (copies: readonly Copy[], writes: readonly Write[]) => Promise<void>;
  /** Whoever changed nothing isn't counted, or everybody else would look at all files again for nothing. */
  readonly letGo: (isChanged: boolean) => Promise<void>;
}

/**
 * A place in line for a project. Only one can stand in it, and nobody else can take the project meanwhile, so a program that
 * saves without a pause can't always come first. It stays from one try to the next, until it has the project or leaves. Like
 * the project itself, it is given back when a program ends. Whoever has the project never asks for one, or two could wait for
 * each other.
 */
export interface Line {
  /** Refuses at once with a `NotSaved` that `isBusy` when it isn't the next one, or somebody still has the project. */
  readonly take: () => Promise<Turn>;
  readonly leave: () => Promise<void>;
}
