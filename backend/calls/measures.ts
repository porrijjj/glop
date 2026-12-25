/** Has the files of open projects measured, while nobody waits for it. */
import type { Project } from '#backend/cache/project.ts';
import { isBusy, pause } from './patience.ts';

/** For how long it works, and then rests, so that every question is answered in between. */
const SLICE = 10;

export class Measures {
  readonly #running = new Set<Project>();
  /** The version of each project that has nothing left to measure. */
  readonly #done = new Map<Project, string>();
  #isClosed = false;

  /** Measures what is new in this version, unless that is known or still going on. The next look starts again what couldn't be done. */
  start(project: Project, version: string): void {
    if (this.#isClosed || this.#running.has(project) || this.#done.get(project) === version) return;
    this.#running.add(project);
    this.#measure(project, version)
      .catch((error: unknown) => {
        if (isBusy(error)) return;
        console.error(project.id, error);
        this.#done.set(project, version); // so that it says so only once
      })
      .finally(() => this.#running.delete(project));
  }

  async #measure(project: Project, version: string): Promise<void> {
    const isNew = !this.#done.has(project);
    const steps = project.measure();
    let step: IteratorResult<void, boolean>;
    do {
      await pause(SLICE);
      if (this.#isClosed) return;
      const end = performance.now() + SLICE;
      do step = steps.next();
      while (step.done !== true && performance.now() < end);
    } while (step.done !== true);
    if (!step.value) return;
    if (isNew) project.tidy();
    this.#done.set(project, version);
  }

  close(): void {
    this.#isClosed = true;
  }
}
