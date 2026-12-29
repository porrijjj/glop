/**
 * What Glopper remembers for somebody on this computer, whatever the project. It is in their own folder, and nobody
 * else can read it.
 */
import { existsSync, promises, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { flush } from './flushed.ts';
import { type Format, read, Unreadable, written } from './json.ts';
import { alone, folderFor, PATIENCE } from './lock.ts';
import { MADE } from './places.ts';
import { moveTo } from './saving.ts';

/**
 * One of those files. Its format rises only when files that are saved already would stop being valid or mean something else,
 * since nothing converts them and nobody could go on with what is in them.
 */
export class AtHome<Of> {
  readonly #name: string;
  readonly #format: Format<Of>;
  readonly #advice: string;
  /** The change that somebody here asked for last. */
  #last: Promise<unknown> = Promise.resolve();

  /** `advice` says what to do about one that is broken. */
  constructor(name: string, format: Format<Of>, advice = 'Fix it or delete it to start fresh') {
    this.#name = name;
    this.#format = format;
    this.#advice = advice;
  }

  /** `home` is the folder of whoever uses this computer. A file that nobody can read is refused, or it would be written over. */
  read(home: string): Of | undefined {
    const file = join(home, MADE, this.#name);
    if (!existsSync(file)) return undefined;
    try {
      return read(this.#format, readFileSync(file, 'utf8'), () => {});
    } catch (error) {
      throw this.#unreadable(file, error);
    }
  }

  /** The same while everything else goes on. */
  async readAside(home: string): Promise<Of | undefined> {
    const file = join(home, MADE, this.#name);
    try {
      return read(this.#format, await promises.readFile(file, 'utf8'), () => {});
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
      throw this.#unreadable(file, error);
    }
  }

  #unreadable(file: string, error: unknown): Unreadable {
    const why = error instanceof Unreadable ? error.message.replaceAll('\n', ', ') : String(error);
    const isBroken = error instanceof Unreadable && error.format === undefined;
    return new Unreadable(`Could not read ${file}: ${why}${isBroken ? `. ${this.#advice}` : ''}`, { cause: error });
  }

  /** The same for what can go on without it. `why` is set when nobody can read it. */
  tried(home: string): { readonly saved?: Of | undefined; readonly why?: string } {
    try {
      return { saved: this.read(home) };
    } catch (error) {
      if (error instanceof Unreadable) return { why: error.message };
      throw error;
    }
  }

  /** Another time after each change, also when it says the same again. */
  changed = (home: string): number => statSync(join(home, MADE, this.#name), { throwIfNoEntry: false })?.mtimeMs ?? 0;

  /**
   * Remembers what `work` makes of what was there before, while everything else in this program goes on, since the disk can
   * take seconds. Those of one program come one after the other, so the last one stays. While another program is at it, it waits
   * for its turn, but not for one that is stuck.
   */
  change<Now extends Of>(home: string, work: (before: Of | undefined) => Now | Promise<Now>): Promise<Now> {
    const save = async () => {
      const now = await work(this.read(home));
      const draft = join(folderFor(home), `${this.#name}.new`);
      writeFileSync(draft, written(this.#format, now), { mode: 0o600 });
      await flush(draft);
      moveTo(draft, join(home, MADE, this.#name));
      return now;
    };
    const until = performance.now() + PATIENCE;
    const mine = this.#last.then(() => alone(home, parse(this.#name).name, { work: save, until }));
    this.#last = mine.catch(() => {});
    return mine;
  }
}
