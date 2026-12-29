/** Reads all texts of a project at once, before somebody takes them in for the first time. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from './few.ts';
import type { Mark } from './look.ts';
import { isRead } from './places.ts';

/**
 * What is in each of these files that is read as text. The system reads several at once, which takes a quarter of the time.
 * One that nobody can read right now is left out.
 */
export async function textsAside(
  root: string,
  seen: ReadonlyMap<string, Mark>,
  onRead = () => {},
): Promise<Map<string, string>> {
  const places = [...seen.keys()].filter(isRead);
  const texts = new Map<string, string>();
  await fewAtATime(places, async (place) => {
    const text = await promises.readFile(join(root, place), 'utf8').catch(() => null);
    if (text !== null) texts.set(place, text);
    onRead();
  });
  return texts;
}
