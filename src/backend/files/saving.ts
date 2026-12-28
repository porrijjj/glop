/**
 * A change on its way into the saved files. Everything is finished in a folder of its own first, so a full disk is noticed
 * before anything changes. For several files, a note there says what goes where. With it, whoever comes next can undo what a
 * program left halfway when it was stopped.
 */
import {
  chmodSync,
  constants,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import { z } from 'zod';
import type { Flushing } from './flushed.ts';
import { fingerprint } from './ids.ts';
import { staysInside } from './inside.ts';
import { MADE } from './places.ts';
import { isBusy } from './sqlite.ts';

/** A file as people know it: its place in the project, or its name when it is somewhere else. */
export function placeOf(root: string, file: string): string {
  const place = relative(root, file).replaceAll('\\', '/');
  return place.startsWith('..') || isAbsolute(place) ? basename(file) : place;
}

/** Why the system refused something, in words for people. None for a mistake in Glopper itself. */
export function whyRefused(root: string, error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  if ('errcode' in error) return isBusy(error) ? 'another program is changing the project' : error.message;
  if (!('syscall' in error)) return undefined;
  return whyNot('path' in error ? placeOf(root, String(error.path)) : 'a file', error);
}

const codeOf = (error: unknown) => (error instanceof Error && 'code' in error ? String(error.code) : undefined);

/** Why a file could not be written, in words that help. */
export const whyNot = (place: string, error: unknown): string => whyCode(place, codeOf(error) ?? String(error));

/** The same for the code that the system gave. */
export function whyCode(place: string, code: string): string {
  if (code === 'ENOSPC') return 'the disk is full';
  if (code === 'EEXIST') return `${place} already exists`;
  if (['EPERM', 'EACCES', 'EBUSY'].includes(code))
    return `${place} cannot be accessed (another program may have it open)`;
  if (code === 'EISDIR') return `${place} is a folder, not a file`;
  return `${place} cannot be read or written (${code})`;
}

const TRIES = 20;
const PAUSE = 50;

/**
 * Moves something to a place, and takes that of a file which is there. It asks right before each try whether it still may,
 * since whoever keeps it waiting can be writing there. Says whether it did.
 */
export function moveTo(from: string, to: string, isFree = () => true): boolean {
  for (let attempt = 1; ; attempt += 1)
    try {
      if (!isFree()) return false;
      renameSync(from, to);
      return true;
    } catch (error) {
      if (attempt === TRIES) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE); // Windows refuses while someone has it open
    }
}

/** Copies a file, also one that nobody may write to. */
export function copied(source: string, file: string): void {
  copyFileSync(source, file);
  chmodSync(file, statSync(file).mode | constants.S_IWUSR);
}

/** Keeps a file under another name too. */
function* kept(file: string, name: string): Flushing<void> {
  try {
    linkSync(file, name);
  } catch {
    copied(file, name); // some disks can't give one file two names
    yield name;
  }
}

export const SAVING = `${MADE}/saving`;
const NOTE = 'note.json';

/** One file of a change. A project from somebody else can bring a note too, so nothing in it may lead out of its folder. */
const row = z.object({
  place: z.string(),
  /** Finished, in the folder of the change. */
  draft: z.string().regex(/^\d+\.new$/u),
  /** What was there before, in the same folder. None for a new file. */
  old: z
    .string()
    .regex(/^\d+\.old$/u)
    .exactOptional(),
  /** How many of the folders it is in were not there before, counted upwards from it. None when all were. */
  made: z.int().min(1).exactOptional(),
  sha256: z.string(),
});
export type Row = z.infer<typeof row>;

/** The folders a file is in, from the closest one upwards. */
function foldersOf(place: string): string[] {
  const names = place.split('/').slice(0, -1);
  return names.map((_, at) => names.slice(0, names.length - at).join('/'));
}

function noteIn(text: string): readonly Row[] | undefined {
  try {
    return z.array(row).parse(JSON.parse(text));
  } catch {
    return undefined;
  }
}

export class Saving {
  readonly #root: string;
  readonly #folder: string;

  constructor(root: string) {
    this.#root = root;
    this.#folder = join(root, SAVING);
  }

  #in(name: string): string {
    return join(this.#folder, name);
  }

  #at(place: string): string {
    return join(this.#root, place);
  }

  start(): void {
    mkdirSync(this.#folder, { recursive: true });
  }

  /**
   * Finishes a file before anything changes, so that it is whole even when the power goes out, and keeps the one whose place
   * it takes.
   */
  *prepare(n: number, place: string, fill: (draft: string) => void, isNew: boolean): Flushing<Row> {
    const [draft, old] = [`${n}.new`, `${n}.old`];
    fill(this.#in(draft));
    yield this.#in(draft);
    if (!isNew) yield* kept(this.#at(place), this.#in(old));
    const made = foldersOf(place).filter((folder) => !existsSync(this.#at(folder))).length;
    return { place, draft, ...(!isNew && { old }), ...(made > 0 && { made }), sha256: fingerprint(this.#in(draft)) };
  }

  *note(rows: readonly Row[]): Flushing<void> {
    writeFileSync(this.#in('note.tmp'), JSON.stringify(rows));
    yield this.#in('note.tmp');
    renameSync(this.#in('note.tmp'), this.#in(NOTE));
  }

  /** Moves it there as a whole, since a copy could be left half written. Says whether it did, which it only does while `isFree`. */
  put({ place, draft }: Row, isFree: () => boolean): boolean {
    mkdirSync(dirname(this.#at(place)), { recursive: true });
    return moveTo(this.#in(draft), this.#at(place), isFree);
  }

  /** What is in the file whose place it took. One that was still open there can have been written since. */
  replaced = ({ old }: Row): Buffer | undefined => (old === undefined ? undefined : readFileSync(this.#in(old)));

  /** Whether anything is left of a change that has not ended. It can have put its file in its place. */
  isBegun = (): boolean => existsSync(this.#folder);

  /** Whether a change of several files has begun and not ended. */
  isNoted = (): boolean => existsSync(this.#in(NOTE));

  /** What a program that was stopped wanted to do, if it had begun. None when Glopper can't have written that. */
  noted(): readonly Row[] | undefined {
    if (!this.isNoted()) return [];
    const rows = noteIn(readFileSync(this.#in(NOTE), 'utf8'));
    return rows?.every(({ place }) => staysInside(this.#root, place)) === true ? rows : undefined;
  }

  isPut({ place, old }: Row): boolean {
    if (!existsSync(this.#at(place))) return false;
    return (
      old === undefined || (existsSync(this.#in(old)) && fingerprint(this.#in(old)) !== fingerprint(this.#at(place)))
    );
  }

  /**
   * Undoes these, and returns why some could not be. What somebody has changed since stays as it is, and so does a folder with
   * anything else in it, or that was there before.
   */
  undo(rows: readonly Row[]): string[] {
    return rows.toReversed().flatMap((one) => {
      try {
        this.#takeBack(one);
        this.#emptied(one);
        return [];
      } catch (error) {
        return [whyNot(one.place, error)];
      }
    });
  }

  #takeBack({ place, old, sha256 }: Row): void {
    const file = this.#at(place);
    const isOurs = () => existsSync(file) && fingerprint(file) === sha256;
    if (old !== undefined) moveTo(this.#in(old), file, isOurs);
    else if (isOurs()) rmSync(file);
  }

  /** Deletes the folders made for a file, as far as nothing is in them. */
  #emptied({ place, made = 0 }: Row): void {
    for (const folder of foldersOf(place).slice(0, made))
      try {
        rmdirSync(this.#at(folder));
      } catch (error) {
        if (codeOf(error) !== 'ENOENT') return; // it was stopped before it made this one, but maybe not the one around it
      }
  }

  /** Forgets the note first, since without it the rest means nothing. */
  end(): void {
    rmSync(this.#in(NOTE), { force: true });
    rmSync(this.#folder, { recursive: true, force: true });
  }
}
