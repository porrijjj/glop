/** The small pictures of files. The page draws one that nobody has yet, and glop keeps it, so it is drawn only once. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { load } from './load.ts';
import { useProject } from './project.ts';

/** What a type of file draws, or nothing when the file is small enough to be its own picture. */
type Draw = (content: Blob) => Promise<Blob | undefined>;

/** Where one is, or that its file can't be read. */
type Preview = { at: string } | 'damaged';

interface Wanted {
  /** Where glop keeps it. */
  place: string;
  /** Where the file is. */
  url: string;
  draw: Draw;
}

/** A large file doesn't hold up all the others, and few of them are in memory at once. */
const MOST = 2;
/** What has begun is finished, also when nobody waits for it any more. */
const { signal: never } = new AbortController();

async function make({ place, url, draw }: Wanted): Promise<Preview> {
  const content = await load(url, { signal: never });
  const drawn = await draw(content).catch(() => 'damaged' as const);
  if (drawn === 'damaged') return drawn;
  if (!drawn) return { at: url };
  const kept = await fetch(place, { method: 'PUT', body: drawn }).catch(() => null);
  return { at: kept?.ok === true ? place : URL.createObjectURL(drawn) };
}

/** Those that were drawn here, by where glop keeps them. */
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
export function usePreview({ preview, url, mark }: Cover, draw: Draw | undefined, near: boolean): Preview | undefined {
  const { id } = useProject();
  const place = mark === undefined ? undefined : `/previews/${encodeURIComponent(id)}/${mark}.webp`;
  const drawn = useSyncExternalStore(
    previews.subscribe,
    useCallback(() => previews.at(place), [place]),
  );
  const isWanted = near && preview === null && drawn === undefined;
  useEffect(() => {
    if (!isWanted || !draw || place === undefined || url === undefined) return () => {};
    const left = new AbortController();
    previews.draw({ place, url, draw }, left.signal).catch(() => {}); // it tries again when it is next near
    return () => left.abort();
  }, [isWanted, draw, place, url]);

  const now = preview === null ? drawn : ({ at: preview } as const);
  const at = now === 'damaged' ? undefined : now?.at;
  const [last, setLast] = useState(at);
  if (at !== undefined && at !== last) setLast(at);
  return now ?? (last === undefined ? undefined : { at: last });
}
