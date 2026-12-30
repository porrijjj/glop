/** Hears what changes in a project, and keeps that until somebody looks there. */
import { Heap } from '#backend/files/heap.ts';
import type { Listening, Storage } from '#backend/storage/storage.ts';

/** What `Due` counts on. */
export interface Hears {
  readonly heap: Heap;
  /** Whether nobody says anything more. */
  readonly isOver: boolean;
  readonly close: () => void;
}

interface Wants {
  readonly onNews?: ((heap: Heap) => void) | undefined;
  readonly onOver?: (() => void) | undefined;
}

export class Hearing implements Hears {
  readonly heap = new Heap();
  /** Resolves once it hears, or nobody can tell. Only a look that begins after that misses nothing. */
  readonly begun: Promise<unknown>;
  readonly #listening: Promise<Listening | null>;
  readonly #onNews: Wants['onNews'];
  #isOver = false;

  constructor(storage: Storage, { onNews, onOver }: Wants = {}) {
    const { heap } = this;
    this.#onNews = onNews;
    const over = () => {
      this.#isOver = true;
      onOver?.();
    };
    this.#listening = storage
      .listen({
        onNews: (place, isMoved) => {
          heap.add(place, isMoved);
          onNews?.(heap);
        },
        onLost: this.lose,
        onOver: over,
      })
      .catch(() => {
        over();
        return null;
      });
    this.begun = this.#listening;
  }

  get isOver(): boolean {
    return this.#isOver;
  }

  /** Somebody couldn't take in all that changed, so whoever looks when it is time has to look at everything. */
  lose = (): void => {
    this.heap.lose();
    this.#onNews?.(this.heap);
  };

  /** Whether everything that changed until now is in the heap once this is over. Nobody knows when it says no. */
  isUpToDate = async (): Promise<boolean> => (await (await this.#listening)?.isUpToDate()) ?? false;

  /** Whether there is another project in the same place by now. */
  isElsewhere = async (): Promise<boolean> => (await (await this.#listening)?.isElsewhere()) ?? false;

  close = (): void => {
    void this.#listening.then((listening) => listening?.close());
  };
}
