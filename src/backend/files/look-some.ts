/** Looks only where somebody said that something changed, which takes a moment in a project of any size. */
import { type Dirent, lstatSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isLookedInto, isOurs, look, type Look, type Mark, NEVER_CHANGES } from './look.ts';
import * as places from './places.ts';
import { asked } from './shut.ts';

/**
 * The places that somebody named, and whether each came, went or got another name. Otherwise only what is in it changed,
 * and of a folder that says nothing, since whatever is new in there has a name of its own.
 */
export type Names = ReadonlyMap<string, boolean>;

/** The files that are there now, and nothing for each that is gone. */
export type Differences = ReadonlyMap<string, Mark | undefined>;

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
  return typeof file === 'object' ? { size: file.size, changed: file.mtimeMs } : file;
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
      const { files, shut } = look(root, [place]);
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

/** What a look at everything would leave out of what came at these places. */
export function leftAt(root: string, names: Names): string[] {
  return Array.from(names).flatMap(([place, isMoved]) => {
    const file = isMoved && !isAtHome(place) ? asked(() => lstatSync(join(root, place))) : undefined;
    if (typeof file !== 'object') return [];
    if (file.isSymbolicLink()) return [place];
    return file.isDirectory() ? look(root, [place]).left : [];
  });
}

/** Those of these files that are at one of the places, or in it. */
export function* knownAt(files: Iterable<string>, folders: ReadonlySet<string>): Iterable<string> {
  for (const place of files)
    for (let end = place.length; end > 0; end = place.lastIndexOf('/', end - 1))
      if (folders.has(place.slice(0, end))) {
        yield place;
        break;
      }
}

/** What somebody saw, with these files as they are now. */
export function withThese({ files, shut }: Look, these: Differences): Look {
  const now = new Map(files);
  for (const [place, mark] of these)
    if (mark) now.set(place, mark);
    else now.delete(place);
  return { files: now, shut };
}

/** The same with every file at these places as it is now. None when somebody has to look at all of it again. */
export function withNewer(root: string, { files, shut }: Look, names: Names): Look | undefined {
  if (names.size === 0) return { files, shut };
  const these = lookSome(root, names, (folders) => knownAt(files.keys(), folders));
  return these && withThese({ files, shut }, these);
}
