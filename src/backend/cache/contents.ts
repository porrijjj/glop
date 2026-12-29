/** Reads the files that records list, without keeping everybody else waiting for the large ones. */
import { statSync } from 'node:fs';
import type { Done } from '#backend/files/done.ts';
import type { Mark } from '#backend/files/look.ts';
import type { Found } from '#backend/rules/disk.ts';
import { contentOf, reading } from './content.ts';
import type { Steps } from './database.ts';

/** How many bytes are read in a moment. */
const MOMENT = 16 << 20;

/** What was in a file, with its size and date right before. Or why nobody could open it. */
type Read = { readonly mark: Mark; readonly found: Found } | { readonly error: unknown };

export class Contents {
  /** Whether somebody reads the large ones while nothing is taken in, and then starts again. */
  readonly isAside: boolean;
  /** Hears what is done of a first look. */
  readonly done: Done | undefined;
  readonly #read = new Map<string, Read>();
  readonly #unread = new Set<string>();
  #left = MOMENT;

  constructor({ isAside = false, done }: { readonly isAside?: boolean; readonly done?: Done | undefined } = {}) {
    this.isAside = isAside;
    this.done = done;
  }

  readonly #onPiece = (bytes: number): void => this.done?.did('byte', bytes);

  /** What is in a file, or none while it has to be read first. Then `isUnread` says so. */
  of(file: string, mark: Mark): Read | undefined {
    const known = this.#read.get(file);
    if (known) return known;
    if (mark.size <= this.#left) {
      this.#left -= mark.size;
      return { mark, found: contentOf(file, this.#onPiece) };
    }
    this.#unread.add(file);
    return undefined;
  }

  get isUnread(): boolean {
    return this.#unread.size > 0;
  }

  /** Keeps what was made without knowing what is in every file from being taken in. */
  refuseUnread(): void {
    if (this.isUnread) throw new Error('Large files have to be read first');
  }

  /** Reads what has to be read first. It can rest after each piece. */
  *read(): Steps<void> {
    for (const file of this.#unread)
      try {
        const { size, mtimeMs: changed } = statSync(file);
        this.#read.set(file, { mark: { size, changed }, found: yield* reading(file, this.#onPiece) });
      } catch (error) {
        this.#read.set(file, { error });
      }
    this.#unread.clear();
    this.rested();
  }

  /** Everybody else had a turn. */
  rested(): void {
    this.#left = MOMENT;
  }
}
