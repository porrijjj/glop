/**
 * What is in the files of a change. Nobody else can change the project meanwhile, so large ones are read before that, and
 * copied if the change does so.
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

/** While a large file isn't read yet. */
const UNREAD: Print = { sha256: '', isPointer: false };

export class Fingerprints {
  readonly #most: number;
  readonly #read = new Map<string, Read>();
  /** Each large file that was copied, by where it is. One can be copied more than once. */
  readonly #copied: (readonly [source: string, copy: ReadyCopy])[] = [];
  readonly #missing: (() => Promise<void>)[] = [];

  /** A file with more bytes than `most` is only read by `read`. */
  constructor(most: number) {
    this.#most = most;
  }

  /**
   * Of files as they are now, by their place in the project that `its` reads, or by their full path when they lie elsewhere
   * on this computer. While a large one isn't read yet it is empty, and `isMissing` says that. What isn't there has none.
   */
  async of(its: Reads, files: readonly string[]): Promise<ReadonlyMap<string, Print | NotRead>> {
    const { here = [], there = [] } = Object.groupBy(files, (file) => (isAbsolute(file) ? 'here' : 'there'));
    const [elsewhere, inside] = await Promise.all([this.#from(ON_COMPUTER, here), this.#from(its, there)]);
    return new Map([...elsewhere, ...inside]);
  }

  async #from(reads: Reads, files: readonly string[]): Promise<ReadonlyMap<string, Print | NotRead>> {
    const prints = new Map<string, Print | NotRead>();
    await fewAtATime([...(await reads.listed(files))], async ([file, mark]) => {
      prints.set(file, 'code' in mark ? mark : await this.#now(reads, file, mark));
    });
    return prints;
  }

  #now(reads: Reads, file: string, mark: Mark): Promise<Print | NotRead> | Print | NotRead {
    const known = this.#read.get(file);
    if (known && isSame(known.mark, mark)) return known.print;
    if (mark.size <= this.#most) return printOf(reads, file);
    this.#missing.push(async () => {
      const seen = (await reads.listed([file])).get(file);
      if (seen && !('code' in seen)) this.#read.set(file, { mark: seen, print: await printOf(reads, file) });
    });
    return UNREAD;
  }

  /** The same copies, with what is ready of each large file. While something isn't ready yet, `isMissing` says that. */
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
    for (const one of this.#missing.splice(0)) await one();
  }

  /** Deletes the copies that no change put in its place. */
  async end(): Promise<void> {
    for (const [, copy] of this.#copied.splice(0)) await copy.drop();
  }
}
