/**
 * What each `glopper wait` on this computer knew when it ended, so that the next one finds what is new. Git can bring something
 * older at any time, and the clock of another computer can be wrong, so no time says that.
 *
 * Several can wait at once, also as the same user. So each only adds a line of its own, with what it knew besides the one
 * before it. Nobody can make this file again. Somebody can delete or damage it at any time, and waiting goes on all the same.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { newId } from './ids.ts';
import { folderFor } from './lock.ts';
import { id, text } from './pieces.ts';
import { MADE } from './places.ts';
import { codeOf } from './shut.ts';
import { inWords, NotSaved } from './write.ts';

const FILE = 'waits.jsonl';

/** `known` are the IDs of what it knew besides what `after` did, which is the one it went on from. */
const ended = z.strictObject({ id, user: id, after: id.optional(), known: z.array(text) });
type Ended = Readonly<z.infer<typeof ended>>;

/** None for a line that somebody was stopped in the middle of. */
function endedIn(line: string): Ended | undefined {
  try {
    return ended.parse(JSON.parse(line));
  } catch {
    return undefined;
  }
}

/** One that nobody can read is like none. */
function textOf(file: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    codeOf(error);
    return '';
  }
}

/** What is there right now. */
export class Waits {
  readonly #root: string;
  readonly #tell: (line: string) => void;
  readonly #all: ReadonlyMap<string, Ended>;

  /** `tell` hears why something can't be saved. Then only the next one has to begin anew. */
  constructor(root: string, tell: (line: string) => void) {
    this.#root = root;
    this.#tell = tell;
    const all = textOf(join(root, MADE, FILE))
      .split('\n')
      .map(endedIn)
      .filter((one) => one !== undefined);
    this.#all = new Map(all.map((one) => [one.id, one]));
  }

  /** The last one of this user that somebody can go on from. What came after that is told once more. */
  last = (user: string): string | undefined =>
    [...this.#all.values()].findLast((one) => one.user === user && this.known(one.id) !== undefined)?.id;

  /** All that one knew, or none when nobody can tell any more. */
  known(last: string): ReadonlySet<string> | undefined {
    const [all, passed] = [new Set<string>(), new Set<string>()];
    for (let next: string | undefined = last; next !== undefined;) {
      const one = this.#all.get(next);
      if (!one || passed.has(next)) return undefined;
      passed.add(next);
      for (const known of one.known) all.add(known);
      next = one.after;
    }
    return all;
  }

  /** Gives an ID for one that ends now, and what saves it. */
  ending(one: Omit<Ended, 'id'>): { readonly id: string; readonly save: () => void } {
    const all = { id: newId(), ...one };
    const save = () => {
      try {
        inWords(this.#root, () => {
          // It begins a line, since somebody can have been stopped in the middle of the last one
          appendFileSync(join(folderFor(this.#root), FILE), `\n${JSON.stringify(all)}\n`);
        });
      } catch (error) {
        if (!(error instanceof NotSaved)) throw error;
        this.#tell(error.message);
      }
    };
    return { id: all.id, save };
  }
}
