/** What a storage said before somebody takes it in. Nobody can wait for it while the cache is being changed. */
import type { Mark } from '#backend/files/look.ts';
import { isEvent } from '#backend/files/places.ts';
import type { NotRead, Storage } from '#backend/storage/storage.ts';
import { portionsOf } from './portions.ts';

export class Fetched {
  readonly #storage: Storage;
  readonly #texts = new Map<string, string | NotRead>();
  readonly #marks: Map<string, Mark | null>;
  readonly #isOnce: boolean;

  /**
   * `marks` are the real ones that somebody knows of events. With `isOnce`, each text is forgotten once it is used, since all
   * of a project take a lot of room.
   */
  constructor(storage: Storage, marks: ReadonlyMap<string, Mark> = new Map(), isOnce = false) {
    this.#storage = storage;
    this.#marks = new Map<string, Mark | null>(marks);
    this.#isOnce = isOnce;
  }

  /** Reads those of these files that nobody has read yet. Of an event it asks for the mark first, so that it is never newer than the text. */
  async read(places: Iterable<string>, onRead?: (count: number) => void): Promise<void> {
    for (const some of portionsOf(places)) {
      const events = some.filter((place) => isEvent(place) && !this.#marks.has(place));
      const marks = await this.#storage.marks(events);
      for (const place of events) this.#marks.set(place, marks.get(place) ?? null);
      const unread = some.filter((place) => !this.#texts.has(place));
      const texts = await this.#storage.texts(unread);
      for (const place of unread) this.#texts.set(place, texts.get(place) ?? { code: 'ENOENT' });
      onRead?.(some.length);
    }
  }

  /** What is in a file, or why nobody can say. */
  text(place: string): string | NotRead | undefined {
    const text = this.#texts.get(place);
    if (this.#isOnce && typeof text === 'string') this.#texts.delete(place);
    return text;
  }

  /** The real mark of an event, or null when it has none any more. */
  mark = (place: string): Mark | null | undefined => this.#marks.get(place);

  /** Those that were gone when somebody wanted to read them. */
  get gone(): string[] {
    return [...this.#texts].flatMap(([place, text]) =>
      typeof text === 'object' && text.code === 'ENOENT' ? [place] : [],
    );
  }
}
