/** Brings a model with everything it needs. */
import type { Cover } from '#calls/shapes/files.ts';
import type { Load } from '#page/pieces/file-type.ts';

export interface Brought {
  readonly content: Blob;
  /** The other files it needs, by the paths written in it. */
  readonly beside: ReadonlyMap<string, Blob>;
}

/** `told` hears how much of the model itself is there. */
export async function bring(
  url: string,
  { needs = {} }: Cover,
  { load, ...how }: { load: Load } & Parameters<Load>[1],
): Promise<Brought> {
  const others = Object.entries(needs).map(async ([name, at]): Promise<[string, Blob]> => [
    name,
    await load(at, { signal: how.signal }),
  ]);
  const [content, ...beside] = await Promise.all([load(url, how), ...others]);
  return { content, beside: new Map(beside) };
}
