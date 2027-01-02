/**
 * Finds out whether a file in a folder outside of a project is another one now, while everything else goes on. The system says
 * nothing of what changes there, and a drive that sleeps can take long to answer.
 */
import { othersAmong } from '#backend/cache/marks.ts';
import type { Project } from '#backend/cache/project.ts';
import { outsideIn } from '#backend/cache/unsaid.ts';

/** How much longer it rests than it looked, so that a slow drive is mostly left alone. */
const CALM = 10;

interface Look {
  /** Whether it found another one, until somebody heard of that. */
  isOther: boolean;
  /** When the next one can begin. None while it goes on. */
  next: number | undefined;
}

export class OutsideNow {
  readonly #looks = new WeakMap<Project, Look>();

  /** Whether the last look found another one. Nobody waits for the next one, which begins here. */
  isOther(project: Project): boolean {
    const look = this.#looks.get(project) ?? { isOther: false, next: 0 };
    this.#looks.set(project, look);
    if (look.next !== undefined && performance.now() >= look.next) void this.#look(project, look);
    const { isOther } = look;
    look.isOther = false;
    return isOther;
  }

  async #look(project: Project, look: Look): Promise<void> {
    const began = performance.now();
    look.next = undefined;
    try {
      const { taking } = project;
      look.isOther = (await othersAmong(taking, outsideIn(taking.db))).length > 0;
    } catch {
      // The next look at the project says what is wrong
    } finally {
      look.next = performance.now() + (performance.now() - began) * CALM;
    }
  }
}
