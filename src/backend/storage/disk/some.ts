/** Looks only where somebody said that something changed, which takes a moment in a project of any size. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import { isOurs, type Mark, NEVER_CHANGES } from '#backend/files/look.ts';
import type { Names } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import { whyShut } from '#backend/files/shut.ts';
import type { Now } from '#backend/storage/storage.ts';
import { Rows } from './rows.ts';
import { foldersTo, isSkipped, markOf, shutSettings, walking } from './walk.ts';

/** Windows can call what is gone by the short name it had for old programs, and nobody knows what that was. */
const SHORT_NAME = /~\d/u;

const isAtHome = (place: string) => places.isIn(place, places.HOME);
/** Something of another project came or went, and with that everything around it is or isn't ours. */
const isOfOthers = (place: string) => !isAtHome(place) && `/${place}/`.includes(`/${places.HOME}/`);

/** Looks at one place after the other, several at once. */
class Places {
  readonly #root: string;
  readonly #rows: Rows;
  readonly #files = new Map<string, Mark>();
  readonly #gone = new Set<string>();
  readonly #shut = new Map<string, string>();
  /** Whether only a look at everything can tell. */
  #isUnsure = false;

  constructor(root: string) {
    this.#root = root;
    this.#rows = new Rows(root);
  }

  get now(): Now | undefined {
    return this.#isUnsure || this.#rows.isAnyShut
      ? undefined
      : { files: this.#files, gone: this.#gone, shut: this.#shut };
  }

  look = async ([place, isMoved]: readonly [string, boolean]): Promise<void> => {
    this.#isUnsure ||= isOfOthers(place);
    if (this.#isUnsure) return;
    const row = await this.#rows.of(place);
    if (await this.#isShut(places.settingAt(place))) return;
    const isFolder = row?.isDirectory() === true;
    if (isFolder && !isMoved) return;
    if (!row || isMoved) this.#gone.add(place);
    if (!row) this.#isUnsure ||= SHORT_NAME.test(place);
    else if (await this.#isOurs(isFolder ? place : (places.folderOf(place) ?? ''))) {
      if (isFolder) await this.#in(place);
      else if (row.isFile() && isOurs(place)) await this.#file(place);
    }
  };

  /** Whether this is one of the files that all records share, and nobody can read it. */
  async #isShut(setting: string | undefined): Promise<boolean> {
    if (setting === undefined || (await this.#rows.of(places.HOME))?.isDirectory() !== true) return false;
    const rows = await this.#rows.in(places.HOME);
    const code = new Map(shutSettings([...rows.values()])).get(setting);
    if (code !== undefined) this.#shut.set(setting, code);
    return code !== undefined;
  }

  async #isOurs(folder: string): Promise<boolean> {
    if (folder === '' || isAtHome(folder)) return true;
    return !isSkipped(folder) && !(await this.#rows.isAnyOthers(foldersTo(folder)));
  }

  async #in(folder: string): Promise<void> {
    for await (const { files, shut } of walking(this.#root, [folder])) {
      if (shut.length > 0) this.#isUnsure = true;
      for (const [file, mark] of files) this.#files.set(file, mark);
    }
  }

  async #file(place: string): Promise<void> {
    const file = places.isEvent(place) ? NEVER_CHANGES : await promises.stat(join(this.#root, place)).catch(whyShut);
    if (typeof file === 'string') this.#isUnsure = true;
    else if (file) this.#files.set(place, 'mtimeMs' in file ? markOf(file) : file);
  }
}

/** Every file of Glopper at these places and in them, as it is now. None when only a look at everything can tell. */
export async function nowAt(root: string, names: Names): Promise<Now | undefined> {
  const all = new Places(root);
  await fewAtATime([...names], all.look);
  return all.now;
}

/** What a look at everything would leave out of what came at these places. */
export async function leftAt(root: string, names: Names): Promise<readonly string[]> {
  const left: string[] = [];
  const folders: string[] = [];
  const came = Array.from(names).filter(([place, isMoved]) => isMoved && !isAtHome(place));
  await fewAtATime(came, async ([place]) => {
    const file = await promises.lstat(join(root, place)).catch(() => null);
    if (file?.isSymbolicLink() === true) left.push(place);
    if (file?.isDirectory() === true) folders.push(place);
  });
  for await (const some of walking(root, folders)) left.push(...some.left);
  return left;
}
