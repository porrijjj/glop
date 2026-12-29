/** Lets whoever waits for a project have it before those who come later. */
import { Lock } from './lock.ts';

/**
 * A place in line for a project. Only one can stand in it, and nobody else can take the project meanwhile, so a program that
 * saves without a pause can't always come first. It stays from one try to the next, until it has the project or leaves. Like
 * the project itself, the system gives it back when a program ends. Whoever has the project never asks for one, or two could
 * wait for each other.
 */
export class Line {
  readonly #root: string;
  #next: Lock | undefined;

  constructor(root: string) {
    this.#root = root;
  }

  /** Refuses at once when it isn't the next one, or somebody still has the project. */
  take(): Lock {
    this.#next ??= new Lock(this.#root, 0, 'next');
    const lock = new Lock(this.#root, 0);
    this.leave();
    return lock;
  }

  leave(): void {
    this.#next?.letGo(false);
    this.#next = undefined;
  }
}
