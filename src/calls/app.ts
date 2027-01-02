/** What the app gives the page beside the calls. In a browser it isn't there, since only the app can reach the system. */
import type { projectId } from './shapes/ids.ts';
import type { z } from 'zod';

/** A newer Glopper. */
export interface Update {
  readonly version: string;
  /** It can be installed once it is `ready`, and is still downloaded while it is `coming`. One that `failed` has to be looked for again. */
  readonly is: 'ready' | 'coming' | 'failed';
  /** How many bytes of it are here, and how many it has, once that is known. */
  readonly got?: { readonly bytes: number; readonly of: number };
  /** Why its download is no longer good. */
  readonly why?: string;
  /** The last one that somebody wanted, when it could not be installed, and why. */
  readonly stopped?: { readonly version: string; readonly why: string };
  /** Whether it is being installed right now, also when this page is newer than the click that began it. */
  readonly isGoingOn?: boolean;
  /** Whether it can't go on before running commands have finished. */
  readonly isWaiting?: boolean;
}

/** What would be lost if the page went now. */
export interface Unkept {
  /** Whether there are words. They are still handed over when the page is only loaded again. */
  readonly words: boolean;
  /** What Glopper said about those. */
  readonly why: string | undefined;
  /** The name of a file that is still being added. */
  readonly file: string | undefined;
}

/** A file that somebody attached with the program that opens it, or without one when it is a program itself. `url` is where the page gets it. */
export interface Startable {
  readonly url: string;
  readonly program?: string;
}

/** What came of starting one, or what somebody has to say first. */
export type Starting =
  | { readonly is: 'started' }
  /** Nobody has chosen the program on this computer, or it is gone. */
  | { readonly is: 'unknown' }
  /**
   * `opens` is the path of the file in the project, and `program` the name of the file that would start. Somebody can only say
   * once for all that it may when `canRemember`.
   */
  | { readonly is: 'asks'; readonly opens: string; readonly program: string; readonly canRemember: boolean }
  /** The file is the program. That always asks, since whoever works on the project can change it at any time. */
  | { readonly is: 'asks to run'; readonly runs: string }
  | { readonly why: string };

export interface App {
  /**
   * Shows the folder dialog of the system. `id` is what `open` and `init` take as the project, and `folder` is only there
   * to be read. None when somebody closes the dialog without choosing.
   */
  readonly chooseFolder: () => Promise<{ readonly id: z.output<typeof projectId>; readonly folder: string } | null>;
  /**
   * Shows a file where it lies, or the folder of a project, in the file explorer of the system. `url` is where the page gets
   * the file, or `/files/PROJECT` for that folder.
   */
  readonly showInFolder: (url: string) => Promise<void>;
  /**
   * Starts a file, or the program that opens it. It only works right after a click or a key, and gives null otherwise. `answer` is for the
   * question that it gave before, and with `unasked` it never asks again about this program in this project. Only Windows has it.
   */
  readonly start?: (file: Startable, answer?: { readonly unasked: boolean }) => Promise<Starting | null>;
  /** Lets somebody choose where that program is, and goes on with the question. None when they close the dialog. */
  readonly chooseProgram?: (file: Startable) => Promise<Starting | null>;
  /**
   * Tells `hear` which update there is, now and whenever that changes. None is null, and an app that can't be updated never
   * tells anything. Gives what ends that.
   */
  readonly onUpdate: (hear: (update: Update | null) => void) => () => void;
  /** Looks for an update right now. It ends once that is downloaded, and gives why it couldn't look or download it. */
  readonly lookForUpdate: () => Promise<string | undefined>;
  /**
   * Puts the update in the place of this Glopper, which then opens here again. It only works right after a click or a key.
   * `first` is what has to be done before, and gives the IDs of the extensions that the new one has to update. It ends when
   * this Glopper stays, such as to keep what somebody is writing.
   */
  readonly restartToUpdate: (first?: Promise<readonly string[]>) => Promise<void>;
  /** Gives up the update while it waits for commands. It ends once that is over, and the update can be installed later. */
  readonly stopWaiting: () => Promise<void>;
  /** The IDs that the Glopper before this one left to update. It gives them only once. */
  readonly unfinished: () => Promise<readonly string[]>;
  /** Says that Glopper doesn't have all that somebody wrote or added here, so the page can't go yet. */
  readonly unkept: (what: Unkept) => void;
}

declare global {
  interface Window {
    readonly glopper?: App;
  }
}
