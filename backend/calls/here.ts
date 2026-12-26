/** The projects on this computer, each open from the first question on. */
import type { Finds } from '#backend/cache/from.ts';
import type { Now } from '#backend/cache/now.ts';
import { Project } from '#backend/cache/project.ts';
import type { Change } from '#backend/files/change.ts';
import { type Folder, Folders } from './folders.ts';
import { Looks } from './looks.ts';
import { Measures } from './measures.ts';
import { besideGit, isBusy, onceRead, oneAtATime, patiently, StillReading } from './patience.ts';
import { refusalIn, Refused } from './refusal.ts';
import { Uses } from './uses.ts';

interface Open {
  readonly project: Project;
  /** When to look at its files again. */
  readonly due: number;
  /** How long it rests between two looks. */
  readonly rest: number;
}
/** A project that nobody could look at the last time. */
interface Failed {
  readonly error: Error;
  readonly due: number;
}
type State = 'ready' | 'reading' | 'missing';

/** Nobody waits longer than this for what an editor or Git changed, unless looking takes long itself. */
const REST = 2000;
/** How much longer it rests than a look kept a processor busy, so that a large project takes a quarter of one at most. */
const CALM = 3;
/** How much longer it rests after it couldn't look at all. */
const CALMER = 10;
/** For how long a change waits for those of others. */
const LONGEST = 30_000;
const SAVED = "Your change was saved, so don't send it again, but it can't be shown right now";

/** Another busy program makes a look take longer, but not keep a processor busy for longer. */
const restAfter = (took: number, { user, system }: NodeJS.CpuUsage): number =>
  Math.max(REST, took, ((user + system) / 1000) * CALM);

export class Here {
  readonly #folders: Folders;
  readonly #finds: Finds;
  readonly #open = new Map<string, Open>();
  readonly #failed = new Map<string, Failed>();
  readonly #inLine = oneAtATime();
  /** The looks that are going on. */
  readonly #looks = new Map<string, Promise<string>>();
  /** How much of each project is read, while that is the first time. */
  readonly #read = new Map<string, number>();
  readonly #seen: Looks;
  readonly #measures = new Measures();
  readonly #uses = new Uses((id) => {
    this.#letGo(id);
  });
  /** The folder of whoever uses this computer. */
  readonly home: string;

  /** `looks` says how it looks at the files. */
  constructor(folders: readonly Folder[], finds: Finds, home: string, looks?: ConstructorParameters<typeof Looks>[0]) {
    this.#seen = new Looks(looks);
    this.home = home;
    this.#folders = new Folders(folders);
    this.#finds = finds;
  }

  /** One that somebody opens while others are open already. */
  add(folder: Folder): void {
    this.#folders.add(folder);
  }

  get ids(): string[] {
    return this.#folders.ids;
  }

  /** Where a project is on this computer. */
  folder(id: string): string {
    return this.#folders.of(id);
  }

  /** Everything on this computer that can draw something on the page, whether or not a project uses it. */
  get drawings(): ReturnType<Finds>['types' | 'views' | 'sections' | 'propertyKinds'][number][] {
    const { types, views, sections, propertyKinds } = this.#finds();
    return [...types, ...views, ...sections, ...propertyKinds];
  }

  /** Those that somebody has asked about. */
  get open(): string[] {
    return [...this.#open.keys()];
  }

  all(): (Folder & { readonly name: string; readonly state: State })[] {
    return this.#folders.all().map(({ id, folder, name, isMissing }) => {
      const state = this.#open.has(id) ? 'ready' : 'reading';
      return { id, folder, name, state: isMissing ? 'missing' : state };
    });
  }

  /** Takes in what changed in the files of a project, once Git is done with them. Only the first look at it is for everybody. */
  look = (id: string): Promise<string> => this.#uses.during(id, () => this.#lookOnce(id));

  #lookOnce(id: string): Promise<string> {
    const folder = this.folder(id);
    const first = this.#open.has(id) ? undefined : this.#looks.get(id);
    if (first) return first;
    const look = this.#lookIfFree(id, folder).finally(() => {
      if (this.#looks.get(id) === look) this.#looks.delete(id);
    });
    this.#looks.set(id, look);
    return look;
  }

  #lookPatiently = (id: string, folder: string): Promise<string> =>
    besideGit(folder, () => patiently(() => this.#takeIn(id, folder)));

  /** One that is open already answers with what it knew when another program keeps it busy. */
  async #lookIfFree(id: string, folder: string): Promise<string> {
    try {
      return await this.#lookPatiently(id, folder);
    } catch (error) {
      const known = this.#open.get(id);
      if (!known || !(error instanceof StillReading)) throw error;
      this.#open.set(id, { ...known, due: performance.now() + REST });
      return known.project.version();
    }
  }

  /** One that can't even be read the first time doesn't stay open. */
  async #takeIn(id: string, folder: string): Promise<string> {
    const [start, busy] = [performance.now(), process.cpuUsage()];
    const { project: known, rest: before = REST } = this.#open.get(id) ?? {};
    let project = known;
    try {
      this.#folders.refuseMissing(id);
      project ??= new Project(id, folder, this.#finds);
      const last = known?.version();
      const version = await this.#seen.aside(project, folder, known ? undefined : (share) => this.#read.set(id, share));
      // What is new is taken in only once, and the first time that takes many times as long as any other look
      const rest = version === last ? restAfter(performance.now() - start, process.cpuUsage(busy)) : before;
      this.#open.set(id, { project, rest, due: performance.now() + rest });
      this.#failed.delete(id);
      this.#measures.start(project, version);
      return version;
    } catch (error) {
      if (!known) project?.close();
      const rest = Math.max(REST, (performance.now() - start) * CALMER);
      if (error instanceof Error && !isBusy(error)) this.#failed.set(id, { error, due: performance.now() + rest });
      throw error;
    } finally {
      this.#read.delete(id);
    }
  }

  /** How much of it is read, while that is the first time. */
  read = (id: string): number | undefined => this.#read.get(id);

  /** The version there is now. What glop changes shows at once, and what others change after a while. */
  version = (id: string): Promise<string> => this.#uses.during(id, () => this.#versionNow(id));

  #versionNow(id: string): Promise<string> {
    const [open, failed] = [this.#open.get(id), this.#failed.get(id)];
    const now = performance.now();
    if (failed && now < failed.due) return Promise.reject(failed.error);
    if (!open || failed || now >= open.due) return this.#looks.get(id) ?? this.look(id);
    return Promise.resolve(open.project.version());
  }

  /** Answers from what was taken in last. The first question of a program looks at the files, so a command always does. */
  ask<Of>(id: string, question: (now: Now) => Of): Promise<Of> {
    return this.#uses.during(id, async () => {
      if (!this.#open.has(id)) await this.look(id);
      return this.#project(id).ask(question);
    });
  }

  /** Changes a project while nobody else can, and answers once that is taken in. `work` finds everything as it is then. */
  change<Of>(id: string, work: (now: Now, all: Change) => (after: Now) => Of): Promise<Of> {
    return this.#uses.during(id, () => this.#change(id, work));
  }

  async #change<Of>(id: string, work: (now: Now, all: Change) => (after: Now) => Of): Promise<Of> {
    const [folder, look] = [this.folder(id), this.look(id)];
    // It gets in line before anything else, so that the last one to come is saved last. Only one that has to read a large
    // file first gets in line again after that, because nobody else waits for it meanwhile
    const saved = await onceRead((fingerprints) =>
      this.#inLine(id, look, () =>
        patiently(() => this.#seen.save(this.#project(id), folder, work, fingerprints), LONGEST),
      ),
    );
    const project = this.#project(id);
    // From here on it is saved, so nothing may do that again
    try {
      const version = await patiently(() => this.#seen.follow(project, folder, saved));
      if (version === undefined) await this.#lookPatiently(id, folder);
      else this.#measures.start(project, version);
      return await patiently(() => project.ask(saved.answer));
    } catch (error) {
      if (error instanceof StillReading) throw new Refused(`${SAVED}, because another program keeps this project busy`);
      const why = refusalIn(error);
      if (why !== undefined) throw new Refused(`${SAVED}: ${why}`);
      throw new Refused(`${SAVED}: ${String(error)}`, undefined, { cause: error });
    }
  }

  #project(id: string): Project {
    const open = this.#open.get(id);
    if (!open) throw new Refused(`There is no project ${id}`);
    return open.project;
  }

  /** Closes a project that nobody uses. On Windows, nobody could rename or delete its folder before. */
  #letGo(id: string): void {
    const open = this.#open.get(id);
    if (!open) return;
    this.#open.delete(id);
    this.#seen.leave(id);
    this.#measures.leave(open.project);
    open.project.close();
  }

  close(): void {
    this.#uses.close();
    this.#seen.close();
    this.#measures.close();
    for (const { project } of this.#open.values()) project.close();
    this.#open.clear();
  }
}
