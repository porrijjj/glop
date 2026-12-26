/** What is in the files of a change. Nobody else can change the project meanwhile, so large ones are read before that. */
import { createHash } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { promises } from 'node:stream';
import { fingerprint } from './ids.ts';
import { notDownloaded, pointerAt } from './pointer.ts';
import { placeOf } from './saving.ts';
import { NotSaved } from './write.ts';

/** A file as it was when it was read. */
interface Read {
  readonly size: number;
  readonly changed: number;
  readonly sha256: string;
}

const seenAt = (file: string) => {
  const { size, mtimeMs: changed } = statSync(file);
  return { size, changed };
};

async function readAside(file: string): Promise<string> {
  const hash = createHash('sha256').setEncoding('hex');
  await promises.pipeline(createReadStream(file, { highWaterMark: 1 << 20 }), hash);
  return String(hash.read());
}

/** Refuses a file that isn't downloaded, since nobody can hand in or copy what isn't here. */
export const ofDownloaded =
  (root: string, of = fingerprint) =>
  (file: string): string => {
    if (pointerAt(file)) throw new NotSaved(notDownloaded(placeOf(root, file)));
    return of(file);
  };

export class Fingerprints {
  readonly #most: number;
  readonly #read = new Map<string, Read>();
  readonly #missing = new Set<string>();
  /** Why some could not be read. */
  readonly #refused = new Map<string, unknown>();

  /** A file with more bytes than `most` is only read by `read`. */
  constructor(most: number) {
    this.#most = most;
  }

  /** Of a file as it is now. While a large one isn't read yet it is empty, and `isMissing` says that. */
  of = (file: string): string => {
    if (this.#refused.has(file)) throw this.#refused.get(file);
    const { size, changed } = seenAt(file);
    const known = this.#read.get(file);
    if (known?.size === size && known.changed === changed) return known.sha256;
    if (size <= this.#most) return fingerprint(file);
    this.#missing.add(file);
    return '';
  };

  /** Whether something was decided without knowing what is in every file. */
  get isMissing(): boolean {
    return this.#missing.size > 0;
  }

  /** Reads what is missing, while everything else goes on. */
  async read(): Promise<void> {
    for (const file of this.#missing)
      try {
        const seen = seenAt(file);
        this.#read.set(file, { ...seen, sha256: await readAside(file) });
      } catch (error) {
        this.#refused.set(file, error); // so that `of` refuses it, where that is said in words
      }
    this.#missing.clear();
  }
}
