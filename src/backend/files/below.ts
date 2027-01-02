/** What belongs to a folder that somebody names as a whole, so that nobody saves more than they meant. */
import type { NotRead } from './shut.ts';

/** The files in a folder and in those in it, by their paths from there, or why nobody can read them. */
export type Below = readonly string[] | NotRead;

/** What people install to build something. Nobody looks into it, so all that is said of it is its name, with a `/` at its end. */
const INSTALLED = 'node_modules';
export const isInstalled = (path: string): boolean => path.endsWith(`${INSTALLED}/`);

/** A name with a dot in front is for programs and often holds keys, such as `.env`. */
export const isHidden = (path: string): boolean => path.split('/').some((name) => name.startsWith('.'));

interface Row {
  readonly name: string;
  readonly isFile: () => boolean;
  readonly isDirectory: () => boolean;
}

/**
 * What counts of the rows of one folder, which is at `inside` with a `/` at its end, and where to look next. Nothing that is
 * hidden counts. It goes behind no link.
 */
export function belowHere(inside: string, rows: readonly Row[]) {
  const own = rows.filter(({ name }) => !isHidden(name));
  const others = own.filter(({ name }) => name !== INSTALLED);
  return {
    files: [
      ...others.filter((row) => row.isFile()).map(({ name }) => inside + name),
      ...(others.length < own.length ? [`${inside}${INSTALLED}/`] : []),
    ],
    folders: others.filter((row) => row.isDirectory()).map(({ name }) => `${inside}${name}/`),
  };
}
