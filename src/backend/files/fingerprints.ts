/** What is in the files of a change. Nobody else can change the project meanwhile, so large ones are read before that. */
import { isAbsolute } from 'node:path';
import { fewAtATime } from './few.ts';
import { isSame, type Mark } from './look.ts';
import { ON_COMPUTER } from './read-on-computer.ts';
import { type Print, printOf, type Reads } from './prints.ts';
import type { NotRead } from './shut.ts';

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
  readonly #missing = new Map<string, Reads>();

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
    this.#missing.set(file, reads);
    return UNREAD;
  }

  /** Whether something was decided without knowing what is in every file. */
  get isMissing(): boolean {
    return this.#missing.size > 0;
  }

  /** Reads what is missing, while everything else goes on. */
  async read(): Promise<void> {
    for (const [file, reads] of this.#missing) {
      const mark = (await reads.listed([file])).get(file);
      if (mark && !('code' in mark)) this.#read.set(file, { mark, print: await printOf(reads, file) });
    }
    this.#missing.clear();
  }
}
