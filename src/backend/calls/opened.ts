/** The projects that somebody uses right now. When the cache of one is damaged, everybody lets go of it and it is made again. */
import type { Finds } from '#backend/cache/from.ts';
import type { Now } from '#backend/cache/now.ts';
import { renew, renewed } from '#backend/cache/opening.ts';
import { Project } from '#backend/cache/project.ts';
import { isDamaged } from '#backend/files/sqlite.ts';
import type { Looks } from './looks.ts';
import type { Measures } from './measures.ts';

export interface OpenedOptions {
  readonly say?: Now['say'] | undefined;
  /** Whether another thread looks at them, so that no thread can make a cache again while the other one has it. */
  readonly isShared: boolean;
}

export class Opened {
  readonly #all = new Map<string, Project>();
  readonly #renewing = new Map<string, Promise<void>>();
  /** How often the cache of each was made again. */
  readonly #renewals = new Map<string, number>();
  readonly #finds: Finds;
  readonly #looks: Looks;
  readonly #measures: Measures;
  readonly #options: OpenedOptions;

  constructor(finds: Finds, looks: Looks, measures: Measures, options: OpenedOptions) {
    this.#finds = finds;
    this.#looks = looks;
    this.#measures = measures;
    this.#options = options;
  }

  get ids(): string[] {
    return [...this.#all.keys()];
  }

  has = (id: string): boolean => this.#all.has(id);
  get = (id: string): Project | undefined => this.#all.get(id);

  /** Whether an extension of it is another one now. When nobody can tell, a look says why. */
  isOther(id: string): boolean {
    try {
      return this.#all.get(id)?.isOtherInstalled() ?? true;
    } catch {
      return true;
    }
  }

  /** One that nobody can ask before it is `put` in. */
  make(id: string, folder: string): Project {
    const { say, isShared } = this.#options;
    return new Project(id, folder, this.#finds, { ...(say && { say }), isShared });
  }

  put(id: string, project: Project): void {
    this.#all.set(id, project);
  }

  /** Closes one. On Windows, nobody could rename or delete its folder before. */
  async leave(id: string): Promise<void> {
    const project = this.#all.get(id);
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
      if (!this.#options.isShared || !isDamaged(error)) throw error;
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
    for (const project of this.#all.values()) project.close();
    this.#all.clear();
  }
}
