/** The projects on this computer, each open from the first question on. */
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Installed } from '#backend/cache/from.ts';
import type { Change } from '#backend/files/change.ts';
import { isProject, lookAside } from '#backend/files/look.ts';
import { nameIn } from '#backend/files/read.ts';
import { change } from '#backend/files/save.ts';
import { Measures } from './measures.ts';
import { besideGit, isBusy, patiently, StillReading } from './patience.ts';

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

/** Nobody waits longer than this for what an editor or Git changed, unless looking takes long itself. */
const REST = 2000;
/** How much longer it rests than it looked, so that a large project doesn't keep the computer busy. */
const CALM = 10;
/** How often it looks again because somebody took in something newer meanwhile. */
const TRIES = 3;

export class Here {
  readonly #folders: ReadonlyMap<string, string>;
  readonly #installed: Installed;
  readonly #open = new Map<string, Open>();
  readonly #failed = new Map<string, Failed>();
  /** The looks that are going on. */
  readonly #looks = new Map<string, Promise<string>>();
  readonly #measures = new Measures();
  #isClosed = false;
  /** The folder of whoever uses this computer. */
  readonly home: string;

  constructor(folders: readonly Folder[], installed: Installed, home: string) {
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

  /** Takes in what changed in the files of a project, once Git is done with them. Only the first look at it is for everybody. */
  look(id: string): Promise<string> {
    const folder = this.folder(id);
    const first = this.#open.has(id) ? undefined : this.#looks.get(id);
    if (first) return first;
    const look = besideGit(folder, () => this.#lookPatiently(id, folder)).finally(() => {
      if (this.#looks.get(id) === look) this.#looks.delete(id);
    });
    this.#looks.set(id, look);
    return look;
  }

  /** One that is open already answers with what it knew when another program keeps it busy. */
  async #lookPatiently(id: string, folder: string): Promise<string> {
    try {
      return await patiently(() => this.#takeIn(id, folder));
    } catch (error) {
      const known = this.#open.get(id)?.project;
      if (!known || !(error instanceof StillReading)) throw error;
      this.#open.set(id, { project: known, due: performance.now() + REST });
      return known.version();
    }
  }

  /** One that can't even be read the first time doesn't stay open. */
  async #takeIn(id: string, folder: string): Promise<string> {
    const start = performance.now();
    const due = () => performance.now() + Math.max(REST, (performance.now() - start) * CALM);
    const known = this.#open.get(id)?.project;
    let project = known;
    try {
      if (!isProject(folder)) throw new Refused(`There is no project in ${folder} any more`);
      project ??= new Project(id, folder, this.#installed);
      const version = await this.#lookAside(project, folder);
      this.#open.set(id, { project, due: due() });
      this.#failed.delete(id);
      this.#measures.start(project, version);
      return version;
    } catch (error) {
      if (!known) project?.close();
      if (error instanceof Error && !isBusy(error)) this.#failed.set(id, { error, due: due() });
      throw error;
    }
  }

  /** Everything else goes on while it looks. */
  async #lookAside(project: Project, folder: string): Promise<string> {
    for (let tries = 0; tries < TRIES; tries += 1) {
      const since = project.version();
      const files = await lookAside(folder);
      if (this.#isClosed) throw new Refused('glop is about to end');
      const version = project.look({ files, since });
      if (version !== undefined) return version;
    }
    project.look();
    return project.version();
  }

  /** The version there is now. What glop changes shows at once, and what others change after a while. */
  version(id: string): Promise<string> {
    const [open, failed] = [this.#open.get(id), this.#failed.get(id)];
    const now = performance.now();
    if (failed && now < failed.due) return Promise.reject(failed.error);
    if (!open || failed || now >= open.due) return this.#looks.get(id) ?? this.look(id);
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
    const folder = this.folder(id);
    // When another program keeps it busy, that shows before anything is saved
    const answer = await patiently(() =>
      change(folder, (all) => {
        project.look();
        return project.askOnce((now) => work(now, all));
      }),
    );
    await this.look(id);
    return project.ask(answer);
  }

  #project(id: string): Project {
    const open = this.#open.get(id);
    if (!open) throw new Refused(`There is no project ${id}`);
    return open.project;
  }

  close(): void {
    this.#isClosed = true;
    this.#measures.close();
    for (const { project } of this.#open.values()) project.close();
    this.#open.clear();
  }
}
