/** Has the files of open projects measured, while nobody waits for it. */
import type { Project } from '#backend/cache/project.ts';
import { isBusy, pause } from './patience.ts';

/** For how long it works, and then rests, so that every question is answered in between. */
const SLICE = 10;

export class Measures {
  readonly #running = new Set<Project>();
  /** What came while one was running, which can have passed that file already. */
  readonly #next = new Map<Project, string>();
  /** The version of each project that has nothing left to measure. */
  readonly #done = new Map<Project, string>();
  /** The projects that were closed. */
  readonly #left = new WeakSet<Project>();
  #isClosed = false;

  /**
   * Measures what is new in this version, unless that is known. It waits for one that is still going on. The next look starts
   * again what couldn't be done.
   */
  start(project: Project, version: string): void {
    if (this.#isClosed || this.#done.get(project) === version) return;
    if (this.#running.has(project)) {
      this.#next.set(project, version);
      return;
    }
    this.#running.add(project);
    this.#measure(project, version)
      .catch((error: unknown) => {
        if (isBusy(error)) return;
        console.error(project.id, error);
        this.#done.set(project, version); // so that it says so only once
      })
      .finally(() => {
        this.#running.delete(project);
        const next = this.#next.get(project);
        this.#next.delete(project);
        if (next !== undefined) this.start(project, next);
      });
  }

  async #measure(project: Project, version: string): Promise<void> {
    const isNew = !this.#done.has(project);
    const steps = project.measure();
    let step: ReturnType<typeof steps.next>;
    let rest = pause(SLICE);
    do {
      await rest;
      if (this.#isClosed || this.#left.has(project)) return;
      const end = performance.now() + SLICE;
      do step = steps.next();
      while (step.done !== true && !step.value && performance.now() < end);
      if (step.done !== true) rest = step.value ?? pause(SLICE);
    } while (step.done !== true);
    if (!step.value) return;
    if (isNew) project.tidy();
    this.#done.set(project, version);
  }

  /** Has nothing more of a project measured, so that it can be closed. */
  leave(project: Project): void {
    this.#left.add(project);
    this.#next.delete(project);
    this.#done.delete(project);
  }

  close(): void {
    this.#isClosed = true;
  }
}
