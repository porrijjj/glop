/**
 * What was known last of each project that somebody opens, for as long as the first look at its files goes on. It can be old, so
 * it is only for whoever shows it, and nothing may be decided by it.
 */
import type { Project } from '#backend/cache/project.ts';
import type { Names } from '#backend/files/names.ts';

export class Early {
  readonly #all = new Map<string, Project>();
  /** Resolves once there is something to show of one. */
  readonly #coming = new Map<string, PromiseWithResolvers<void>>();
  /** The records of each that were looked at before all others, by their places. */
  readonly #first = new WeakMap<Project, Set<string>>();
  #changed = Promise.withResolvers<void>();

  get ids(): string[] {
    return [...this.#all.keys()];
  }

  /** Resolves with the next look that begins or is over. */
  get changed(): Promise<void> {
    return this.#changed.promise;
  }

  of = (id: string): Project | undefined => this.#all.get(id);

  put(id: string, project: Project): void {
    this.#all.set(id, project);
    this.#coming.get(id)?.resolve();
    this.#coming.delete(id);
    this.#tell();
  }

  /** From here on, everything is known of it, or it is closed. */
  end(id: string): Project | undefined {
    const project = this.#all.get(id);
    if (this.#all.delete(id)) this.#tell();
    return project;
  }

  #tell(): void {
    this.#changed.resolve();
    this.#changed = Promise.withResolvers();
  }

  /** Resolves with the next one that is `put` in, or once the look is over. */
  async next(id: string, look: Promise<unknown>): Promise<void> {
    const coming = this.#coming.get(id) ?? Promise.withResolvers<void>();
    this.#coming.set(id, coming);
    await Promise.race([look, coming.promise]);
  }

  /** Where the files of records are that somebody has on the screen, so that they are looked at before all others. Each is only once. */
  first(id: string, records: readonly string[]): { readonly project: Project; readonly names: Names } | undefined {
    const project = this.#all.get(id);
    if (!project) return undefined;
    const before = this.#first.get(project) ?? new Set();
    this.#first.set(project, before);
    const places = project.ask(({ items }) => records.flatMap((record) => items.named(record)?.row.place ?? []));
    const names = new Map(places.filter((place) => !before.has(place)).map((place) => [place, true]));
    for (const place of names.keys()) before.add(place);
    return names.size === 0 ? undefined : { project, names };
  }
}
