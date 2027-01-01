/**
 * What a storage said of the files that records list. Nobody can wait for it while the cache is being changed, so whoever takes
 * something in goes on without what isn't known yet, and all of that is asked together afterwards.
 */
import type { Done } from '#backend/files/done.ts';
import { fewAtATime } from '#backend/files/few.ts';
import { isSame, type Mark } from '#backend/files/look.ts';
import type { Listed } from '#backend/storage/brought.ts';
import type { NotRead } from '#backend/storage/storage.ts';
import { Content, type Inside } from './content.ts';
import { NotFetched } from './not-fetched.ts';
import { portionsOf } from './portions.ts';

/** Several smaller files are read at once, and larger ones one after the other. */
const LARGE = 1 << 20;

/** After so many times, a file that others take in all the time is left to them, since they hear of it. */
const MOST = 10;

/** What the cache knows of a file. It has no mark when it wasn't there. */
export interface Before {
  readonly mark: Mark | undefined;
  /** Whether it knows what is in it. */
  readonly isRead: boolean;
}

interface Wanted {
  readonly before: Before;
  /** Whether somebody also wants to know what is in it. */
  readonly isRead: boolean;
}

interface Said {
  /** The mark in the cache when somebody asked. With another one there, somebody took in something newer meanwhile. */
  readonly before: Mark | undefined;
  /** Null when there is no such file. */
  readonly now: Mark | NotRead | null;
  found?: Inside | NotRead;
}

export class Contents {
  readonly #files: Listed;
  /** Hears what is done of a first look. Nobody else wants the cache then, so that can wait for a file halfway. */
  readonly done: Done | undefined;
  readonly #said = new Map<string, Said>();
  readonly #unasked = new Map<string, Wanted>();
  readonly #unread = new Map<string, number>();
  /** Those whose words somebody wants. */
  readonly #texts = new Set<string>();
  #times = 0;
  /** Whether nobody could say something since `sure` began. */
  #isUnsure = false;

  constructor(files: Listed, done?: Done) {
    this.#files = files;
    this.done = done;
  }

  /** The mark that a file has now, or null when there is none. None while nobody asked for it, given what the cache knows of it. */
  mark(place: string, before: Before, isRead: boolean): Mark | NotRead | null | undefined {
    const said = this.#said.get(place);
    if (said && isSame(said.before, before.mark)) return said.now;
    if (said && before.isRead && this.#times >= MOST) return before.mark ?? null;
    this.#unasked.set(place, { before, isRead: isRead || this.#unasked.get(place)?.isRead === true });
    this.#isUnsure = true;
    return undefined;
  }

  /** Asks for a file that somebody will want to know as much of as the last time. */
  need = (place: string, before: Before): void => void this.mark(place, before, before.isRead);

  /** From now on `found` also has the words of this file. */
  wantText = (place: string): void => void this.#texts.add(place);

  /** What is in a file with this mark, or why nobody can read it. None while nobody did. */
  found(place: string, { size }: Mark): Inside | NotRead | undefined {
    const found = this.#said.get(place)?.found;
    if (found && ('code' in found || found.text !== undefined || !this.#texts.has(place))) return found;
    this.#unread.set(place, size);
    this.#isUnsure = true;
    return undefined;
  }

  /** What somebody makes of these files, or none when that takes more than what is known. */
  sure<Of>(make: () => Of): Of | undefined {
    this.#isUnsure = false;
    const made = make();
    return this.#isUnsure ? undefined : made;
  }

  get isMissing(): boolean {
    return this.#unasked.size > 0 || this.#unread.size > 0;
  }

  /** Keeps what was made without knowing all of it from being taken in. */
  refuseMissing(): void {
    if (this.isMissing) throw new NotFetched([]);
  }

  /** Asks for all that was missing. */
  async fetch(): Promise<void> {
    this.#times += 1;
    const unasked = [...this.#unasked];
    this.#unasked.clear();
    for (const some of portionsOf(unasked)) {
      const marks = await this.#files.listed(some.map(([place]) => place));
      for (const [place, { before, isRead }] of some) {
        const now = marks.get(place) ?? null;
        this.#said.set(place, { before: before.mark, now });
        if (!isRead || !now || 'code' in now || (before.isRead && isSame(before.mark, now))) continue;
        this.#unread.set(place, now.size);
      }
    }
    const unread = Map.groupBy(this.#unread, ([, size]) => size > LARGE);
    this.#unread.clear();
    await fewAtATime(unread.get(false) ?? [], this.#read);
    for (const one of unread.get(true) ?? []) await this.#read(one);
  }

  readonly #read = async ([place]: readonly [string, number]): Promise<void> => {
    const content = new Content(this.#texts.has(place));
    const why = await this.#files.read(place, (piece) => {
      content.add(piece);
      this.done?.did('byte', piece.length);
    });
    const said = this.#said.get(place);
    if (said) said.found = why ?? content.end();
  };
}
