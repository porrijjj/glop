/** What a change saves, and why nothing was saved. */
import { inTerminal, onPage, type Sentence } from '#backend/rules/sentence.ts';
import { sayFolder } from './places.ts';
import { codeOf, type NotRead } from './shut.ts';
import { isBusy } from './sqlite.ts';
import { whyCode, whyRefused } from './why-not.ts';

/** Why nothing was saved, or what was if that could not be undone. */
export class NotSaved extends Error {
  override name = 'NotSaved';
  /** Whether it stays so, however often somebody asks for the same. */
  readonly isFinal: boolean;
  /** Whether somebody else has the project right now, so the same can work in a moment. */
  readonly isBusy: boolean;
  /** The same for a command. */
  readonly typed: string;

  constructor(
    why: Sentence,
    options: { readonly cause?: unknown; readonly isFinal?: boolean; readonly isBusy?: boolean } = {},
  ) {
    super(onPage(why), options);
    this.typed = inTerminal(why);
    this.isFinal = options.isFinal === true;
    this.isBusy = options.isBusy === true;
  }
}

/** Why, when a new file would take the place of another one. */
export const alreadyThere = (place: string) =>
  new NotSaved(`${place} already exists; IDs cannot be reused, even after deletion`);

/** Why, when somebody else changed a file while this went on. */
export const changedMeanwhile = (place: string) =>
  new NotSaved(`Nothing was saved because ${place} changed at the same time. Try again`);

/** Why, when a file is where a folder has to be. */
export const noFolder = (file: string) => new NotSaved(`Nothing was saved because ${file} is a file, not a folder`);

/** Why, when nobody can read a file. */
export const refusedAt = (place: string, { code }: NotRead) =>
  new NotSaved(`Nothing was saved because ${whyCode(place, code)}`);

/** Why, when nobody may look into a folder. */
export const refusedIn = (folder: string, code: string) => refusedAt(sayFolder(folder), { code });

/** What the system refuses, in words. Anything else stays as it is. */
export function worded(root: string, error: unknown): unknown {
  const why = whyRefused(root, error);
  return why === undefined
    ? error
    : new NotSaved(`Nothing was saved because ${why}`, { cause: error, isBusy: isBusy(error) });
}

/** Does something that changes a project. What the system refuses is said in words. */
export function inWords<Of>(root: string, work: () => Of): Of {
  try {
    return work();
  } catch (error) {
    throw worded(root, error);
  }
}

/** Looks at a file or folder that somebody named. That the system refuses it, as in a closed folder, is said in words too. */
export function wordedAt<Of>(file: string, look: (file: string) => Of): Of {
  try {
    return look(file);
  } catch (error) {
    throw new NotSaved(whyCode(file, codeOf(error)), { cause: error });
  }
}

export interface Write {
  readonly place: string;
  readonly content: string;
  /** What is there now. None for a file that nobody has yet. */
  readonly before: Buffer | undefined;
  /** Nobody has looked whether there is one, so that shows once it is saved. */
  readonly isMade?: true;
}
/** One that only tries whether it could be saved says the same as before. */
export const isOther = ({ content, before }: Write): boolean => before?.toString() !== content;

export interface Copy {
  readonly place: string;
  /** The place of a file in the project, or the full path of one that lies elsewhere on this computer. */
  readonly source: string;
  /** Of what is copied. */
  readonly sha256: string;
  /** What it is called when it was copied before, as in a change with much to read. Then it only has to be put in its place. */
  readonly ready?: string;
}

/** A copy of a file that has no place in the project yet. */
export interface ReadyCopy {
  readonly name: string;
  /** Of what was copied, which can be another one than whoever asked for it knew. */
  readonly sha256: string;
  /** Deletes it, unless it is in its place by now. */
  readonly drop: () => Promise<void>;
}
