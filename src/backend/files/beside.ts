/** Whether a file that another one names can come along with it. */
import { isAbsolute, posix } from 'node:path';
import { isHidden } from './below.ts';
import { type Change, isSameFile } from './change.ts';
import { hasFile } from './file-at.ts';
import * as onComputer from './on-computer.ts';
import { path as listable } from './pieces.ts';
import type { FileType } from './file-type.ts';
import { placeBeside, plain, quietly, realOf, saidAt } from './said-by-file.ts';

/** What others keep there, such as a key, is for nobody else. So a file that somebody got from anywhere can't bring it into a project. */
const HIDDEN = 'hidden files outside the project are never copied';

/** An empty folder is that of the project. */
export const isInside = (folder: string, place: string): boolean =>
  folder === '' ? !place.startsWith('../') : place.startsWith(`${folder}/`);

/** `called` is its name when that only differs in capitals, which isn't the same file on every computer. `wrong` is why nobody can attach what the other file says. */
export type State = 'there' | 'missing' | 'outside' | { readonly called: string } | { readonly wrong: string };

export type Its = Pick<Change, 'root' | 'known'>;

export function stateOf(all: Its, folder: string, place: string): State {
  if (!isInside(folder, place)) return 'outside';
  const isElsewhere = isAbsolute(place);
  const path = isElsewhere ? place.slice(folder.length + 1) : place;
  const wrong = listable.safeParse(path).error?.issues[0]?.message;
  if (wrong !== undefined) return { wrong };
  if (isElsewhere && isHidden(path)) return { wrong: HIDDEN };
  if (isElsewhere) return onComputer.hasFile(folder, path) ? 'there' : 'missing';
  if (!hasFile(all, place)) return 'missing';
  const real = all.known.place(place);
  return typeof real === 'string' && real !== place && isSameFile(real, place)
    ? { called: posix.basename(real) }
    : 'there';
}

/** What a file loads once it runs and that isn't among those `along`, by its paths from the folder of the file. Nobody misses what isn't there. */
export function loadedAlone(
  types: readonly FileType[],
  all: Its,
  { place, folder, along }: { readonly place: string; readonly folder: string; readonly along: ReadonlySet<string> },
): string[] {
  const file = realOf(all.known.real)(place);
  if (typeof file !== 'string') return [];
  const isLeft = (other: string) => !along.has(other) && stateOf(all, folder, other) === 'there';
  return (saidAt(types, place, file, quietly).loads ?? [])
    .filter((name) => isLeft(placeBeside(place, name)))
    .map(plain);
}
