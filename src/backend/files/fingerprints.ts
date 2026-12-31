/**
 * What is in the files of a change. Nobody else can change the project meanwhile, so when there is much to read, that is done
 * before, and what the change copies is copied then too.
 */
import { isAbsolute } from 'node:path';
import { fewAtATime } from './few.ts';
import { isSame, type Mark } from './look.ts';
import { ON_COMPUTER } from './read-on-computer.ts';
import type { Asks } from './asked-for.ts';
import { type Print, printOf, type Reads } from './prints.ts';
import type { NotRead } from './shut.ts';
import type { Copy, ReadyCopy } from './write.ts';

/** A file as it was when it was read. */
interface Read {
  readonly mark: Mark;
  readonly print: Print | NotRead;
}

/** While a file isn't read yet that `read` reads. */
const UNREAD: Print = { sha256: '' };
/** Opening a file takes time too, so one with fewer bytes counts as this many. */
const LEAST = 10_000;

export class Fingerprints {
  readonly #most: number;
  /** How many bytes there were to read since `read` was called last. */
  #bytes = 0;
  readonly #read = new Map<string, Read>();
  /** Each file that was copied before, by where it is. One can be copied more than once. */
  readonly #copied: (readonly [source: string, copy: ReadyCopy])[] = [];
  readonly #missing: (() => Promise<void>)[] = [];

  /** When there are more bytes to read than `most` in all, only `read` reads them. */
  constructor(most: number) {
    this.#most = most;
  }

  /**
   * Of files as they are now, by their place in the project that `its` reads, or by their full path when they lie elsewhere
   * on this computer. While one has to wait for `read` it is empty, and `isMissing` says that. What isn't there has none.
   */
  async of(its: Reads, files: readonly string[]): Promise<ReadonlyMap<string, Print | NotRead>> {
    const { here = [], there = [] } = Object.groupBy(files, (file) => (isAbsolute(file) ? 'here' : 'there'));
    const [elsewhere, inside] = await Promise.all([this.#from(ON_COMPUTER, here), this.#from(its, there)]);
    return new Map([...elsewhere, ...inside]);
  }

  async #from(reads: Reads, files: readonly string[]): Promise<ReadonlyMap<string, Print | NotRead>> {
    const prints = new Map<string, Print | NotRead>();
    const unread: string[] = [];
    for (const [file, mark] of await reads.listed(files)) {
      const known = this.#read.get(file);
      if ('code' in mark) prints.set(file, mark);
      else if (known && isSame(known.mark, mark)) prints.set(file, known.print);
      else {
        unread.push(file);
        this.#bytes += Math.max(mark.size, LEAST);
      }
    }
    const isMuch = this.#bytes > this.#most;
    if (isMuch) this.#missing.push(() => this.#readAll(reads, unread));
    await fewAtATime(unread, async (file) => {
      prints.set(file, isMuch ? UNREAD : await printOf(reads, file));
    });
    return prints;
  }

  async #readAll(reads: Reads, files: readonly string[]): Promise<void> {
    await fewAtATime([...(await reads.listed(files))], async ([file, mark]) => {
      if (!('code' in mark)) this.#read.set(file, { mark, print: await printOf(reads, file) });
    });
  }

  /** The same copies, with what is ready of each file that was read before. While something isn't ready yet, `isMissing` says that. */
  ready(its: Pick<Asks, 'copyFirst'>, copies: readonly Copy[]): Copy[] {
    const left = new Set(this.#copied);
    return copies.map((copy) => {
      const { source, sha256 } = copy;
      if (!this.#read.has(source)) return copy;
      const found = [...left].find(([from, one]) => from === source && one.sha256 === sha256);
      if (found) {
        left.delete(found);
        return { ...copy, ready: found[1].name };
      }
      this.#missing.push(async () => {
        this.#copied.push([source, await its.copyFirst(source)]);
      });
      return copy;
    });
  }

  /** Whether something was decided without knowing what is in every file. */
  get isMissing(): boolean {
    return this.#missing.length > 0;
  }

  /** Reads and copies what is missing, while everything else goes on. */
  async read(): Promise<void> {
    this.#bytes = 0;
    for (const one of this.#missing.splice(0)) await one();
  }

  /** Deletes the copies that no change put in its place. */
  async end(): Promise<void> {
    for (const [, copy] of this.#copied.splice(0)) await copy.drop();
  }
}
