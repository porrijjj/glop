/**
 * The small pictures of files. The page draws one that nobody has yet, and Glopper keeps it, so it is drawn only once.
 */
import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { keep, load } from '#page/data/load.ts';
import { reach } from '#page/data/reach.ts';
import { tryAgain } from '#page/pieces/again.ts';

/** What a type of file draws, or nothing when the file is small enough to be its own picture. */
type Draw = (file: Cover, how: { load: typeof load; signal: AbortSignal }) => Promise<Blob | undefined>;

/** Where one is, or that its file can't be read. */
type Preview = { at: string } | 'damaged';

interface Wanted {
  /** Where Glopper keeps it, or `#` and any name when it keeps none. */
  place: string;
  file: Cover;
  draw: Draw;
}

/** A large file doesn't hold up all the others, and few of them are in memory at once. */
const MOST = 2;
/** What has begun is finished, also when nobody waits for it any more. */
const { signal: never } = new AbortController();

function make(wanted: Wanted): Promise<Preview> {
  let lost: { why: unknown } | undefined;
  const bring: typeof load = (url, how) =>
    load(url, how).catch((why: unknown) => {
      lost = { why };
      throw why;
    });
  const draw = () => {
    lost = undefined;
    return once(wanted, bring);
  };
  return tryAgain<Preview>(draw, reach).catch(() => {
    if (lost) throw lost.why; // nobody has seen yet whether it can be read
    return 'damaged';
  });
}

async function once({ place, file, draw }: Wanted, bring: typeof load): Promise<Preview> {
  const drawn = await draw(file, { load: bring, signal: never });
  if (!drawn) {
    if (file.url === undefined) throw new Error('There is nothing to show');
    return { at: file.url };
  }
  const isKept = !place.startsWith('#') && (await keep(place, drawn));
  return { at: isKept ? place : URL.createObjectURL(drawn) };
}

/** Those that were drawn here, by where Glopper keeps them. */
export class Previews {
  readonly #drawn = new Map<string, Preview>();
  readonly #begun = new Map<string, Promise<Preview>>();
  readonly #waiting = new Set<() => void>();
  readonly #changes = new EventTarget();
  #free = MOST;

  /** Undefined until it is drawn. */
  at = (place: string | undefined): Preview | undefined => (place === undefined ? undefined : this.#drawn.get(place));

  subscribe = (changed: () => void) => {
    this.#changes.addEventListener('change', changed);
    return () => this.#changes.removeEventListener('change', changed);
  };

  /** Draws it when it is its turn, unless somebody else has by then. Fails when the file can't be reached. */
  async draw(wanted: Wanted, signal: AbortSignal): Promise<void> {
    const { place } = wanted;
    await this.#turn(signal);
    try {
      if (this.#drawn.has(place)) return;
      const own = this.#begun.get(place) ?? make(wanted);
      this.#begun.set(place, own);
      this.#drawn.set(place, await own);
      this.#changes.dispatchEvent(new Event('change'));
    } finally {
      this.#begun.delete(place);
      this.#next();
    }
  }

  async #turn(signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    if (this.#free > 0) {
      this.#free -= 1;
      return;
    }
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    this.#waiting.add(resolve);
    signal.addEventListener('abort', () => this.#waiting.delete(resolve) && reject(new Error('Nobody waits for it')));
    await promise;
  }

  #next(): void {
    const [first] = this.#waiting;
    if (!first) {
      this.#free += 1;
      return;
    }
    this.#waiting.delete(first);
    first();
  }
}

const previews = new Previews();

/**
 * The small picture of a file, which is drawn once the file is `near` the screen. The one before stays until there is one of
 * a new save. Nothing yet when it is still coming.
 */
export function usePreview(file: Cover, draw: Draw | undefined, near: boolean): Preview | undefined {
  const { preview, url, previewAt: place } = file;
  const drawn = useSyncExternalStore(
    previews.subscribe,
    useCallback(() => previews.at(place), [place]),
  );
  const isWanted = near && preview === null && drawn === undefined;
  const start = useEffectEvent((at: string, signal: AbortSignal) => {
    if (draw && url !== undefined) previews.draw({ place: at, file, draw }, signal).catch(() => {}); // it tries again when it is next near
  });
  useEffect(() => {
    const left = new AbortController();
    if (isWanted && place !== undefined) start(place, left.signal);
    return () => left.abort();
  }, [isWanted, place]);

  const now = preview === null ? drawn : ({ at: preview } as const);
  const at = now === 'damaged' ? undefined : now?.at;
  const [last, setLast] = useState(at);
  if (at !== undefined && at !== last) setLast(at);
  return now ?? (last === undefined ? undefined : { at: last });
}
