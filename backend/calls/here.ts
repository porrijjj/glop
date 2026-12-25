/** The projects on this computer, each open from the first question on. */
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import { isGitAtWork } from '#backend/files/git.ts';
import { isProject } from '#backend/files/look.ts';
import { nameIn } from '#backend/files/read.ts';
import type { Area } from '#backend/rules/shapes.ts';

interface Folder {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly folder: string;
}
interface Open {
  readonly project: Project;
  /** When to look at its files again. */
  due: number;
}
type State = 'ready' | 'reading' | 'missing';

/** Git mostly needs a moment. When it takes this long, it may have crashed. */
const PATIENCE = 10_000;
const PAUSE = 50;
/** Nobody waits longer than this for what an editor or Git changed, unless looking takes long itself. */
const REST = 2000;
/** How much longer it rests than it looked, so that a large project doesn't keep the computer busy. */
const CALM = 10;

export const pause = (time: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, time);
  });

export class Here {
  readonly #folders: ReadonlyMap<string, string>;
  readonly #installed: readonly Area[];
  readonly #open = new Map<string, Open>();

  /** `installed` are the areas there are on this computer. */
  constructor(folders: readonly Folder[], installed: readonly Area[]) {
    this.#folders = new Map(folders.map(({ id, folder }) => [id, folder]));
    this.#installed = installed;
  }

  get ids(): string[] {
    return [...this.#folders.keys()];
  }

  #folder(id: string): string {
    const folder = this.#folders.get(id);
    if (folder === undefined) throw new Refused(`There is no project ${id}. Use ${this.ids.join(' or ')}`);
    return folder;
  }

  all(): (Folder & { readonly name: string; readonly state: State })[] {
    return Array.from(this.#folders, ([id, folder]) => {
      const state = isProject(folder) ? 'ready' : 'missing';
      return {
        id,
        folder,
        name: nameIn(folder) ?? id,
        state: state === 'ready' && !this.#open.has(id) ? 'reading' : state,
      };
    });
  }

  /** Takes in what changed in the files of a project, once Git is done with them. */
  async look(id: string): Promise<string> {
    const folder = this.#folder(id);
    for (let waited = 0; isGitAtWork(folder) && waited < PATIENCE; waited += PAUSE) await pause(PAUSE);
    if (!isProject(folder)) throw new Refused(`There is no project in ${folder} any more`);
    const open = this.#open.get(id) ?? { project: new Project(id, folder, this.#installed), due: 0 };
    const start = performance.now();
    const version = open.project.look();
    const end = performance.now();
    open.due = end + Math.max(REST, (end - start) * CALM);
    this.#open.set(id, open);
    return version;
  }

  /** The version there is now. What glop changes shows at once, and what others change after a while. */
  version(id: string): Promise<string> {
    const open = this.#open.get(id);
    if (!open || performance.now() >= open.due) return this.look(id);
    return Promise.resolve(open.project.version());
  }

  /** Answers from what was taken in last. The first question of a program looks at the files, so a command always does. */
  async ask<Of>(id: string, question: (now: Now) => Of): Promise<Of> {
    if (!this.#open.has(id)) await this.look(id);
    const open = this.#open.get(id);
    if (!open) throw new Refused(`There is no project ${id}`);
    return open.project.ask(question);
  }

  close(): void {
    for (const { project } of this.#open.values()) project.close();
    this.#open.clear();
  }
}
