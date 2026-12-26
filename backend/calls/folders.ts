/** Which projects there are on this computer, and where. */
import { isProject } from '#backend/files/look.ts';
import { nameIn } from '#backend/files/read.ts';
import { Refused } from './refusal.ts';

export interface Folder {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly folder: string;
}
interface Told extends Folder {
  readonly name: string;
  readonly isMissing: boolean;
}

export class Folders {
  readonly #all: Map<string, string>;

  constructor(all: readonly Folder[]) {
    this.#all = new Map(all.map(({ id, folder }) => [id, folder]));
  }

  add({ id, folder }: Folder): void {
    this.#all.set(id, folder);
  }

  get ids(): string[] {
    return [...this.#all.keys()];
  }

  of(id: string): string {
    const folder = this.#all.get(id);
    if (folder === undefined) throw new Refused(`There is no project ${id}. Use ${this.ids.join(' or ')}`);
    return folder;
  }

  all(): Told[] {
    return Array.from(this.#all, ([id, folder]) => ({
      id,
      folder,
      name: nameIn(folder) ?? id,
      isMissing: !isProject(folder),
    }));
  }

  /** Somebody can move or delete one while glop runs. */
  refuseMissing(id: string): void {
    const folder = this.of(id);
    if (!isProject(folder)) throw new Refused(`There is no longer a project in ${folder}`);
  }
}
