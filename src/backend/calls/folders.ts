/** Which projects there are on this computer, and where. */
import { forget, know, knownOn, listedOn } from '#backend/files/known.ts';
import { type Found, foundIn, isProject } from '#backend/files/around.ts';
import { realPath } from '#backend/files/real-path.ts';
import { toUse } from '#backend/rules/lists.ts';
import { aboutOf } from '#backend/storage/single.ts';
import { Refused } from './refusal.ts';

export interface Folder {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly folder: string;
}
interface Told extends Folder {
  readonly name: string;
  readonly found: Found;
}

export class Folders {
  /** The last one that somebody opened comes first. */
  #all: ReadonlyMap<string, string>;
  /** Those that somebody chose in the app, by an ID that nobody can guess. */
  readonly #chosen = new Map<string, string>();
  /** Each is saved after the one before, so that the last one comes first. */
  #saving: Promise<unknown> = Promise.resolve();
  /** Those that somebody opened before are not all here, since nobody could read which ones those are. */
  #isLost = false;

  constructor(all: readonly Folder[]) {
    this.#all = new Map(all.map(({ id, folder }) => [id, folder]));
  }

  /**
   * Takes one in that somebody opens while others are open already, and remembers it as the last one. Gives its ID. For one
   * that is on the list, nobody waits until the disk has that, which can take seconds, and it doesn't matter when it can't be
   * saved. This program doesn't end before it is.
   */
  async remember(home: string, folder: string): Promise<string> {
    const saving = this.#saving.then(() => know(home, folder, this.#known));
    this.#saving = saving.catch(() => {});
    const known = listedOn(home, folder) ?? (await saving);
    this.#all = new Map([[known.id, known.folder], ...this.#all]);
    return known.id;
  }

  /** Takes one off the list. Another window can have done that already. */
  async forget(home: string, id: string): Promise<void> {
    const folder = this.#all.get(id);
    if (folder === undefined) return;
    const saving = this.#saving.then(() => forget(home, folder));
    this.#saving = saving.catch(() => {});
    await saving;
    this.#all = new Map([...this.#all].filter(([one]) => one !== id));
  }

  get #known(): Folder[] {
    return Array.from(this.#all, ([id, folder]) => ({ id, folder }));
  }

  /** Why some can be missing here. Once somebody has corrected that, they come in after those that were opened meanwhile. */
  whyLost(home: string): string | undefined {
    const { saved, why } = knownOn(home);
    if (why === undefined && this.#isLost) {
      const open = new Set(this.#all.values());
      const others = saved.filter(({ id, folder }) => !this.#all.has(id) && !open.has(folder));
      this.#all = new Map([...this.#all, ...others.map(({ id, folder }) => [id, folder] as const)]);
    }
    this.#isLost = why !== undefined;
    return why;
  }

  choose({ id, folder }: Folder): void {
    this.#chosen.set(id, folder);
  }

  chosen(id: string): string | undefined {
    return this.#chosen.get(id);
  }

  get ids(): string[] {
    return [...this.#all.keys()];
  }

  of(id: string): string {
    const folder = this.#all.get(id);
    if (folder === undefined) throw new Refused(`Unknown project ${id}${toUse(this.ids, ' or ')}`);
    return folder;
  }

  /** The ID of the one in a folder, however somebody wrote that. */
  at(folder: string): string | undefined {
    const own = realPath(folder);
    return this.ids.find((id) => this.#all.get(id) === own);
  }

  all = (): Promise<Told[]> =>
    Promise.all(
      Array.from(this.#all, async ([id, folder]) => {
        const { name = id } = await aboutOf(folder);
        return { id, folder, name, found: foundIn(folder) };
      }),
    );

  /** Why this Glopper can't use it. */
  whyOther = async (id: string): Promise<string | undefined> => (await aboutOf(this.of(id))).whyOther;

  /** Somebody can move or delete one while Glopper runs. */
  refuseMissing(id: string): void {
    const folder = this.of(id);
    if (!isProject(folder)) throw new Refused(`${folder} no longer contains a Glopper project`);
  }
}
