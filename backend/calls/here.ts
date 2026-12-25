/** The projects on this computer, each open from the first question on. */
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import { isGitAtWork } from '#backend/files/git.ts';
import { isProject } from '#backend/files/look.ts';
import { nameIn } from '#backend/files/read.ts';
import { change } from '#backend/files/save.ts';
import type { Area } from '#backend/rules/shapes.ts';

interface Folder {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly folder: string;
}
interface Open {
  readonly project: Project;
  /** When to look at its files again. */
  readonly due: number;
}
/** A project that nobody could look at the last time. */
interface Failed {
  readonly error: Error;
  readonly due: number;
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
  readonly #failed = new Map<string, Failed>();
  /** The folder of whoever uses this computer. */
  readonly home: string;

  /** `installed` are the areas there are on this computer. */
  constructor(folders: readonly Folder[], installed: readonly Area[], home: string) {
    this.home = home;
    this.#folders = new Map(folders.map(({ id, folder }) => [id, folder]));
    this.#installed = installed;
  }

  get ids(): string[] {
    return [...this.#folders.keys()];
  }

  /** Where a project is on this computer. */
  folder(id: string): string {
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
    const folder = this.folder(id);
    for (let waited = 0; isGitAtWork(folder) && waited < PATIENCE; waited += PAUSE) await pause(PAUSE);
    const start = performance.now();
    const due = () => performance.now() + Math.max(REST, (performance.now() - start) * CALM);
    try {
      if (!isProject(folder)) throw new Refused(`There is no project in ${folder} any more`);
      const { project, version } = this.#taken(id, folder);
      this.#open.set(id, { project, due: due() });
      this.#failed.delete(id);
      return version;
    } catch (error) {
      if (error instanceof Error) this.#failed.set(id, { error, due: due() });
      throw error;
    }
  }

  /** One that can't even be read the first time doesn't stay open. */
  #taken(id: string, folder: string): { project: Project; version: string } {
    const known = this.#open.get(id)?.project;
    const project = known ?? new Project(id, folder, this.#installed);
    try {
      return { project, version: project.look() };
    } catch (error) {
      if (!known) project.close();
      throw error;
    }
  }

  /** The version there is now. What glop changes shows at once, and what others change after a while. */
  version(id: string): Promise<string> {
    const [open, failed] = [this.#open.get(id), this.#failed.get(id)];
    const now = performance.now();
    if (failed && now < failed.due) return Promise.reject(failed.error);
    if (!open || failed || now >= open.due) return this.look(id);
    return Promise.resolve(open.project.version());
  }

  /** Answers from what was taken in last. The first question of a program looks at the files, so a command always does. */
  async ask<Of>(id: string, question: (now: Now) => Of): Promise<Of> {
    if (!this.#open.has(id)) await this.look(id);
    return this.#project(id).ask(question);
  }

  /** Changes a project while nobody else can, and answers once that is taken in. `work` finds everything as it is then. */
  async change<Of>(id: string, work: (now: Now, all: Change) => (after: Now) => Of): Promise<Of> {
    await this.look(id);
    const project = this.#project(id);
    const answer = change(this.folder(id), (all) => {
      project.look();
      return project.askOnce((now) => work(now, all));
    });
    await this.look(id);
    return project.ask(answer);
  }

  #project(id: string): Project {
    const open = this.#open.get(id);
    if (!open) throw new Refused(`There is no project ${id}`);
    return open.project;
  }

  close(): void {
    for (const { project } of this.#open.values()) project.close();
    this.#open.clear();
  }
}
