import { existsSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { filesOf } from '#backend/files/places.ts';
import type { Move } from './tasks.ts';

/** Gives each file that a task shows a name of its own among those of the task. */
export function mover(root: string, task: string, place: string, copies: Map<string, string>): Move {
  const taken = new Map<string, string>();
  return (path) => {
    const known = taken.get(path);
    if (known !== undefined) return known;
    const ending = extname(path);
    const name = basename(path, ending);
    const names = new Set(Array.from(taken.values(), (one) => one.toLowerCase()));
    let own = `files/${name}${ending}`;
    for (let n = 2; names.has(own.toLowerCase()); n += 1) own = `files/${name}-${n}${ending}`;
    taken.set(path, own);
    const source = join(root, dirname(task), path);
    if (existsSync(source)) copies.set(filesOf(place) + own.slice('files'.length), source);
    return own;
  };
}
