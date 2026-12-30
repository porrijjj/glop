/** What is in the folders of a disk. */
import { type Dirent, promises } from 'node:fs';
import { join } from 'node:path';
import { folderOf } from '#backend/files/places.ts';
import { whyShut } from '#backend/files/shut.ts';
import { isOthers } from './walk.ts';

/** Each folder is only read once, and names count as they are written, also where the system finds others. */
export class Rows {
  readonly #root: string;
  readonly #all = new Map<string, Promise<ReadonlyMap<string, Dirent>>>();
  /** Whether nobody may look into one of them. */
  isAnyShut = false;

  constructor(root: string) {
    this.#root = root;
  }

  async #read(folder: string): Promise<ReadonlyMap<string, Dirent>> {
    const rows = await promises.readdir(join(this.#root, folder), { withFileTypes: true }).catch(whyShut);
    if (typeof rows === 'string') this.isAnyShut = true;
    return new Map(typeof rows === 'object' ? rows.map((row) => [row.name, row]) : []);
  }

  in(folder: string): Promise<ReadonlyMap<string, Dirent>> {
    const rows = this.#all.get(folder) ?? this.#read(folder);
    this.#all.set(folder, rows);
    return rows;
  }

  /** None for what isn't there, or lies behind a link. */
  async of(place: string): Promise<Dirent | undefined> {
    const folder = folderOf(place) ?? '';
    if (folder !== '' && (await this.of(folder))?.isDirectory() !== true) return undefined;
    return (await this.in(folder)).get(place.slice(folder === '' ? 0 : folder.length + 1));
  }

  /** Whether one of these folders, which lie in each other, is another project or another checkout. */
  async isAnyOthers(folders: readonly string[]): Promise<boolean> {
    for (const folder of folders) if (isOthers(this.#root, folder, [...(await this.in(folder)).values()])) return true;
    return false;
  }
}
