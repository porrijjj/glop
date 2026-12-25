/** Writes several files as one: all of them, or none. */
import { createHash } from 'node:crypto';
import {
  constants,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { newId } from './ids.ts';
import { MADE } from './places.ts';

/** Why nothing was saved, or what was if that could not be undone. */
export class NotSaved extends Error {
  override name = 'NotSaved';
}

export interface Write {
  readonly place: string;
  readonly content: string;
  /** What is there now. None for a file that nobody has yet. */
  readonly before: Buffer | undefined;
}
export interface Copy {
  readonly place: string;
  readonly source: string;
}

export const fingerprint = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

const codeOf = (error: unknown) => (error instanceof Error && 'code' in error ? error.code : undefined);

/** Gives a finished file its name, which nobody may have yet. */
function create(draft: string, file: string): void {
  try {
    linkSync(draft, file);
  } catch (error) {
    if (codeOf(error) === 'EEXIST') throw error;
    copyFileSync(draft, file, constants.COPYFILE_EXCL); // some disks can't give one file two names
  }
}

const TRIES = 20;
const PAUSE = 50;

/** Puts a finished file in the place of another. */
function replace(draft: string, file: string): void {
  for (let attempt = 1; ; attempt += 1)
    try {
      renameSync(draft, file);
      return;
    } catch (error) {
      if (attempt === TRIES) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE); // Windows refuses while someone is reading it
    }
}

/** Finishes a file where nobody looks and then puts it in its place, so nobody ever reads half of one. */
function put(root: string, place: string, fill: (draft: string) => void, finish: typeof create): void {
  const draft = join(root, MADE, `${newId()}.tmp`);
  mkdirSync(dirname(join(root, place)), { recursive: true });
  try {
    fill(draft);
    finish(draft, join(root, place));
  } finally {
    rmSync(draft, { force: true });
  }
}

interface Step {
  readonly place: string;
  readonly run: () => void;
  readonly undo: () => void;
}

/** Undoes these and returns the places where that failed. */
const undone = (steps: readonly Step[]) =>
  steps.toReversed().flatMap(({ place, undo }) => {
    try {
      undo();
      return [];
    } catch {
      return [place];
    }
  });

function isAsBefore(root: string, { place, before }: Write): boolean {
  const file = join(root, place);
  if (!existsSync(file)) return before === undefined;
  return before?.equals(readFileSync(file)) ?? false;
}

/** Only while the project is locked. */
export function writeAll(root: string, copies: readonly Copy[], writes: readonly Write[]): void {
  const changed = writes.find((one) => !isAsBefore(root, one));
  if (changed) throw new NotSaved(`Nothing was saved, because ${changed.place} changed at the same time. Try again.`);
  const step = (place: string, fill: (draft: string) => void, before?: Buffer): Step => ({
    place,
    run() {
      put(root, place, fill, before ? replace : create);
    },
    undo() {
      if (before)
        put(
          root,
          place,
          (draft) => {
            writeFileSync(draft, before);
          },
          replace,
        );
      else rmSync(join(root, place));
    },
  });
  const steps = [
    ...copies.map(({ place, source }) =>
      step(place, (draft) => {
        copyFileSync(source, draft);
      }),
    ),
    ...writes.map(({ place, content, before }) =>
      step(
        place,
        (draft) => {
          writeFileSync(draft, content);
        },
        before,
      ),
    ),
  ];
  for (const [n, { run }] of steps.entries())
    try {
      run();
    } catch (error) {
      const left = undone(steps.slice(0, n));
      const why = error instanceof Error ? error.message : String(error);
      throw new NotSaved(
        left.length > 0 ? `Only a part was saved: ${left.join(', ')}. ${why}` : `Nothing was saved. ${why}`,
        { cause: error },
      );
    }
}
