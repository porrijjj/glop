/** The projects that somebody uses right now. When the cache of one is damaged, everybody lets go of it and it is made again. */
import type { Finds } from '#backend/cache/from.ts';
import type { Now } from '#backend/cache/now.ts';
import { renew, renewed } from '#backend/cache/opening.ts';
import { Project } from '#backend/cache/project.ts';
import { isDamaged } from '#backend/files/sqlite.ts';
import { Early } from './early.ts';
import type { Looks } from './looks.ts';
import type { Measures } from './measures.ts';
import { OutsideNow } from './outside-now.ts';

/** Somebody closed the project during a look. */
export const LET_GO = new Error('The project was closed');

export interface Speaking {
  /** How it speaks to whoever asks. */
  readonly say?: Now['say'] | undefined;
}

export class Opened {
  readonly #all = new Map<string, Project>();
  /** Those that somebody still looks at for the first time. */
  readonly early = new Early();
  readonly #renewing = new Map<string, Promise<void>>();
  /** How often the cache of each was made again. */
  readonly #renewals = new Map<string, number>();
  readonly #finds: Finds;
  readonly #looks: Looks;
  readonly #measures: Measures;
  readonly #say: Speaking['say'];
  readonly #outside = new OutsideNow();

  constructor(finds: Finds, looks: Looks, measures: Measures, say?: Speaking['say']) {
    this.#finds = finds;
    this.#looks = looks;
    this.#measures = measures;
    this.#say = say;
  }

  /** Those that there is something to show of. */
  get ids(): string[] {
    return [...this.#all.keys(), ...this.early.ids];
  }

  has = (id: string): boolean => this.#all.has(id);
  get = (id: string): Project | undefined => this.#all.get(id);

  /** What there is to show of one, which `look` looks at for the first time when it isn't open. */
  async shown(id: string, look: () => Promise<unknown>): Promise<Project> {
    const now = () => this.#all.get(id) ?? this.early.of(id);
    const known = now();
    if (known) return known;
    const looking = look();
    await this.early.next(id, looking);
    if (!now()) await looking;
    const shown = now();
    if (!shown) throw new Error('A look has to open the project');
    return shown;
  }

  /** Whether an extension of it, or a file in a folder outside, is another one now. When nobody can tell, a look says why. */
  isOther(id: string): boolean {
    const project = this.#all.get(id);
    if (!project) return true;
    try {
      return project.isOtherInstalled() || this.#outside.isOther(project);
    } catch {
      return true;
    }
  }

  /** One that shows at most what was known last before it is `put` in. */
  make = (id: string, folder: string): Project => new Project(id, folder, this.#finds, this.#say);

  put(id: string, project: Project): void {
    this.early.end(id);
    this.#all.set(id, project);
  }

  /** Closes one. On Windows, nobody could rename or delete its folder before. */
  async leave(id: string): Promise<void> {
    const project = this.early.end(id) ?? this.#all.get(id);
    this.#all.delete(id);
    if (project) this.#measures.leave(project);
    project?.close();
    await this.#looks.leave(id);
  }

  /** Resolves once nobody makes its cache again any more. Whoever opened it before would keep that from being deleted. */
  ready = (id: string): Promise<void> => this.#renewing.get(id) ?? Promise.resolve();

  /** Does something with a project. When its cache turns out to be damaged, it does it again with a new one, or says so when `isOnce`. */
  async sound<Of>(id: string, folder: string, work: () => Of | Promise<Of>, isOnce = false): Promise<Of> {
    await this.ready(id);
    const renewals = this.#renewals.get(id);
    try {
      return await work();
    } catch (error) {
      if (!isDamaged(error)) throw error;
      // Several can find out at once, and what the first one opened after that is a new one
      if (this.#renewals.get(id) === renewals) await this.#renew(id, folder);
      else await this.ready(id);
      if (isOnce) throw renewed();
    }
    return work();
  }

  #renew(id: string, folder: string): Promise<void> {
    const again = async () => {
      await this.leave(id);
      renew(folder);
    };
    const renewing = this.#renewing.get(id) ?? again().finally(() => this.#renewing.delete(id));
    this.#renewing.set(id, renewing);
    this.#renewals.set(id, (this.#renewals.get(id) ?? 0) + 1);
    return renewing;
  }

  close(): void {
    for (const id of this.early.ids) this.early.end(id)?.close();
    for (const project of this.#all.values()) project.close();
    this.#all.clear();
  }
}
