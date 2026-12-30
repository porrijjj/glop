/** Asks a storage for everything there is, some of it at a time. */
import { Gathering, type Mark, type Whole } from '#backend/files/look.ts';
import { isEvent } from '#backend/files/places.ts';
import type { Storage } from './storage.ts';

/** So many are asked for together. */
const SOME = 5000;

/** Every file of Glopper in a project. `onFound` hears how many more it found. */
export async function wholeOf(storage: Storage, onFound?: (count: number) => void): Promise<Whole> {
  const all = new Gathering();
  for await (const some of storage.list()) {
    all.add(some);
    onFound?.(some.files.length);
  }
  return all.whole;
}

/** The real mark of every event in what somebody saw. One that nobody can ask for it now is asked the next time. */
export async function eventsOf(
  storage: Storage,
  seen: ReadonlyMap<string, Mark>,
  onAsked?: (count: number) => void,
): Promise<ReadonlyMap<string, Mark>> {
  const events = [...seen.keys()].filter(isEvent);
  const all = new Map<string, Mark>();
  for (let at = 0; at < events.length; at += SOME) {
    const some = events.slice(at, at + SOME);
    for (const [place, mark] of await storage.marks(some)) all.set(place, mark);
    onAsked?.(some.length);
  }
  return all;
}
