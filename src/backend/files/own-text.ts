/** Something that Glopper remembers for somebody, whatever the project. */
import { type Format, read, Unreadable, written } from './json.ts';
import type { Keeps } from './keeps.ts';

/** What can go on without it. `why` is set when nobody can read it. */
export interface Tried<Of> {
  readonly saved?: Of | undefined;
  readonly why?: string;
}

export function without(error: unknown): { readonly why: string } {
  if (error instanceof Unreadable) return { why: error.message };
  throw error;
}

/**
 * One of those texts. Its format rises only when those that are saved already would stop being valid or mean something else,
 * since nothing converts them and nobody could go on with what is in them.
 */
export class OwnText<Of> {
  readonly #name: string;
  readonly #format: Format<Of>;
  readonly #advice: string;

  /** `advice` says what to do about one that is broken. */
  constructor(name: string, format: Format<Of>, advice = 'Fix it or delete it to start fresh') {
    this.#name = name;
    this.#format = format;
    this.#advice = advice;
  }

  /** What is in one that is `called` like this. One that nobody can read is refused, or it would be written over. */
  in(called: string, text: string | undefined): Of | undefined {
    if (text === undefined) return undefined;
    try {
      return read(this.#format, text, () => {});
    } catch (error) {
      throw this.unreadable(called, error);
    }
  }

  unreadable(called: string, error: unknown): Unreadable {
    const why = error instanceof Unreadable ? error.message.replaceAll('\n', ', ') : String(error);
    const isBroken = error instanceof Unreadable && error.format === undefined;
    return new Unreadable(`Could not read ${called}: ${why}${isBroken ? `. ${this.#advice}` : ''}`, { cause: error });
  }

  async #once(keeps: Keeps, text: Promise<string | undefined>): Promise<Of | undefined> {
    const said = await text.catch((error: unknown) => {
      throw this.unreadable(this.called(keeps), error);
    });
    return this.in(this.called(keeps), said);
  }

  read = (keeps: Keeps): Promise<Of | undefined> => this.#once(keeps, keeps.text(this.#name));

  tried = (keeps: Keeps): Promise<Tried<Of>> => this.read(keeps).then((saved) => ({ saved }), without);

  changed = (keeps: Keeps): Promise<number> => keeps.changed(this.#name);

  called = (keeps: Keeps): string => keeps.called(this.#name);

  /** Remembers what `work` makes of what was there before, while everything else goes on. */
  async change<Now extends Of>(keeps: Keeps, work: (before: Of | undefined) => Now | Promise<Now>): Promise<Now> {
    const made = Promise.withResolvers<Now>();
    await keeps.change(this.#name, async (text) => {
      const now = await work(await this.#once(keeps, text));
      made.resolve(now);
      return written(this.#format, now);
    });
    return made.promise;
  }
}
