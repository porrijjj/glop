/** Looks only where somebody said that something changed, which takes a moment in a project of any size. */
import { type Dirent, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isOurs, type Mark, NEVER_CHANGES } from '#backend/files/look.ts';
import type { Differences, Names } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import { asked } from '#backend/files/shut.ts';
import { isLookedInto, lookAtOnce, markOf } from './walk.ts';

/** Windows can call what is gone by the short name it had for old programs, and nobody knows what that was. */
const SHORT_NAME = /~\d/u;

const isAtHome = (place: string) => places.isIn(place, places.HOME);
/** Something of another project came or went, and with that everything around it is or isn't ours. */
const isOfOthers = (place: string) => !isAtHome(place) && `/${place}/`.includes(`/${places.HOME}/`);

/** What is in folders. Each is only read once, and names count as they are written, also where the system finds others. */
class Rows {
  readonly #root: string;
  readonly #all = new Map<string, ReadonlyMap<string, Dirent>>();
  /** Whether nobody may look into one of them. */
  isAnyShut = false;

  constructor(root: string) {
    this.#root = root;
  }

  #in(folder: string): ReadonlyMap<string, Dirent> {
    const known = this.#all.get(folder);
    if (known) return known;
    const rows = asked((): readonly Dirent[] => readdirSync(join(this.#root, folder), { withFileTypes: true }));
    if (typeof rows === 'string') this.isAnyShut = true;
    const now = new Map(typeof rows === 'object' ? rows.map((row) => [row.name, row]) : []);
    this.#all.set(folder, now);
    return now;
  }

  /** None for what isn't there, or lies behind a link. */
  of(place: string): Dirent | undefined {
    const folder = places.folderOf(place) ?? '';
    if (folder !== '' && this.of(folder)?.isDirectory() !== true) return undefined;
    return this.#in(folder).get(place.slice(folder === '' ? 0 : folder.length + 1));
  }
}

function markAt(root: string, place: string): Mark | string | undefined {
  if (places.isEvent(place)) return NEVER_CHANGES;
  const file = asked(() => statSync(join(root, place)));
  return typeof file === 'object' ? markOf(file) : file;
}

/**
 * Every file of Glopper at these places and in them, as it is now. `known` gives those that somebody saw there before. None
 * when only a look at everything can tell.
 */
export function lookSome(
  root: string,
  names: Names,
  known: (folders: ReadonlySet<string>) => Iterable<string>,
): Differences | undefined {
  const rows = new Rows(root);
  const now = new Map<string, Mark | undefined>();
  const moved = new Set<string>();
  for (const [place, isMoved] of names) {
    if (isOfOthers(place)) return undefined;
    const row = rows.of(place);
    if (row?.isDirectory() === true && !isMoved) continue;
    if (row ? isMoved : true) moved.add(place);
    if (!row && SHORT_NAME.test(place)) return undefined;
    const folder = row?.isDirectory() === true ? place : (places.folderOf(place) ?? '');
    if (!row || !(isAtHome(place) || folder === '' || isLookedInto(root, folder))) continue;
    if (row.isDirectory()) {
      const { files, shut } = lookAtOnce(root, [place]);
      if (shut.size > 0) return undefined;
      for (const [file, mark] of files) now.set(file, mark);
    } else if (row.isFile() && isOurs(place)) {
      const mark = markAt(root, place);
      if (typeof mark === 'string') return undefined;
      now.set(place, mark);
    }
  }
  if (rows.isAnyShut) return undefined;
  if (moved.size > 0) for (const place of known(moved)) if (!now.has(place)) now.set(place, undefined);
  return now;
}
