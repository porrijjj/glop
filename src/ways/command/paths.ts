import { readFileSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { wordedAt } from '#backend/calls/at-home.ts';
import { Mistyped } from './mistyped.ts';
import { type Form, nameOf, type Options } from './options.ts';

/** Where somebody types the path of a file. */
interface Place {
  readonly folder: string;
  /** The folder of the project. */
  readonly root: string;
  /** Its folder in the worktree they are in, if they are in one. */
  readonly worktree: string | undefined;
}

const foundAt = (file: string) => wordedAt(file, () => statSync(file, { throwIfNoEntry: false }));
const isFile = (file: string) => foundAt(file)?.isFile() === true;
const withSlashes = (file: string) => file.replaceAll('\\', '/');

/** The path of a file from this folder. None when it lies outside. */
function inside(folder: string, file: string): string | undefined {
  const path = relative(folder, file);
  return isAbsolute(path) || /^\.\.(?:[\\/]|$)/u.test(path) ? undefined : withSlashes(path);
}

/**
 * A file that is there, or a folder where one can come from anywhere, seen from the folder somebody is in, by its path from the folder of the project, or by its full one
 * when it lies outside. Anything else stays as they typed it, since a call also knows a file by less.
 *
 * What somebody has in a worktree is never the file with the same path in the project, which can say something else.
 */
function pathOf(typed: string, { isFromAnywhere }: Form, { folder, root, worktree }: Place): string {
  if (typed.includes('://')) return typed;
  const file = resolve(folder, typed);
  const isThere = isFile(file) || (isFromAnywhere && foundAt(file)?.isDirectory() === true);
  const copy = worktree === undefined ? undefined : inside(worktree, file);
  if (copy !== undefined && isFromAnywhere) return withSlashes(file);
  if (copy !== undefined && isThere)
    throw new Mistyped(
      `${typed} is in a Git worktree; Glopper only tracks files in the main checkout. Use ${withSlashes(join(root, copy))}`,
    );
  const path = inside(root, file);
  const own = path === undefined || path === '' ? withSlashes(file) : path;
  return isThere ? own : withSlashes(typed);
}

/** Not every shell puts files in the place of a wildcard. `how` says how to name several instead. */
function refuseWild(all: readonly unknown[], folder: string, how: string): void {
  for (const one of all.map(String))
    if (/[*?]/u.test(one) && !one.includes('://') && !isFile(resolve(folder, one)))
      throw new Mistyped(`File not found: ${one}. Wildcards are not supported; ${how}`);
}

const UTF8 = new TextDecoder('utf-8', { fatal: true }); // it leaves out the mark that some programs put at the start

/** What is in the file that somebody names in place of JSON, since some shells take the quotes out of what is typed. */
export function jsonIn(folder: string, typed: string): string {
  const file = resolve(folder, typed);
  if (!isFile(file)) throw new Mistyped(`File not found: ${typed}`);
  const content = readFileSync(file);
  try {
    return UTF8.decode(content);
  } catch {
    throw new Mistyped(`${typed} is not UTF-8 text. Save it as UTF-8 and try again`);
  }
}

/** What a call takes, with the path of every file as the call knows it. */
export function withPaths(
  takes: Readonly<Record<string, unknown>>,
  { words, named }: Options,
  place: Place,
): Record<string, unknown> {
  const options = new Map([...words, ...named].map((option) => [option.field, option]));
  return Object.fromEntries(
    Object.entries(takes).map(([field, value]) => {
      const option = options.get(field);
      const under = option?.under;
      if (under?.isPath === true && typeof value === 'object' && value !== null)
        return [
          field,
          Object.fromEntries(Object.entries(value).map(([name, one]) => [pathOf(name, under, place), one])),
        ];
      if (option?.isPath !== true) return [field, value];
      const known = (one: unknown): unknown => (typeof one === 'string' ? pathOf(one, option, place) : one);
      if (!Array.isArray(value)) return [field, known(value)];
      refuseWild(
        value,
        place.folder,
        words.includes(option) ? 'list each file separately' : `repeat ${nameOf(field)} for each file`,
      );
      return [field, value.map(known)];
    }),
  );
}
