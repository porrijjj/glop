import { readFileSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { Unreadable } from '#backend/files/json.ts';
import type { Move } from './comment.ts';

const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** The pictures a document shows, by their places from the folder of its task. */
const picturesIn = (document: string, text: string) =>
  Array.from(text.matchAll(/!\[[^\]]*\]\(<?([^)>\s]+)/gu), ([, path = '']) => path)
    .filter((path) => !path.includes(':'))
    .map((path) => posix.join(posix.dirname(document), path));

/** How many folders all of these are in together. */
function sharedBy(paths: readonly string[]): number {
  const [first = [], ...others] = paths.map((path) => path.split('/').slice(0, -1));
  const differs = first.findIndex((name, n) => others.some((folders) => folders[n] !== name));
  return differs < 0 ? first.length : differs;
}

interface Task {
  readonly root: string;
  /** Its file. */
  readonly place: string;
  /** The file that names them. */
  readonly saidIn: string;
  /** What shows the files, and so has them in a folder of its own. */
  readonly event: string;
  /** All that this names. */
  readonly paths: readonly string[];
}

/**
 * Gives every file that a task or a comment on it shows its place among those of the task. They stay in the same folders
 * beside each other, so a document still finds its pictures. `copies` gets where each comes from.
 */
export function mover(
  { root, place, saidIn, event, paths: named }: Task,
  copies: Map<string, string>,
  notices: string[],
): Move {
  const paths = [...new Set(named.map((path) => posix.normalize(path)))];
  const shared = sharedBy(paths);
  const move = (path: string) => `files/${event}/${posix.normalize(path).split('/').slice(shared).join('/')}`;
  const at = (path: string) => join(root, dirname(place), path);
  const taken = new Map<string, string>();
  for (const path of paths) {
    const other = taken.get(path.toLowerCase());
    if (other !== undefined) throw new Unreadable(`it names ${other} and ${path}, so write both the same way`);
    taken.set(path.toLowerCase(), path);
    if (!isFile(at(path))) {
      notices.push(`${saidIn}: there is no file ${path}, so only its name stays`);
      continue;
    }
    copies.set(move(path), at(path));
    const shown = /\.md$/iu.test(path) ? picturesIn(path, readFileSync(at(path), 'utf8')) : [];
    for (const one of new Set(shown))
      if (!paths.includes(one) && isFile(at(one)))
        notices.push(`${saidIn}: ${path} shows ${one}, which stays behind because it isn't listed together with it`);
  }
  return move;
}
