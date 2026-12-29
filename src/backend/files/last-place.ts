/** Where the app was last, beside what it keeps about its window. */
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { AtHome } from './at-home.ts';
import { saved } from './json.ts';
import { MADE } from './places.ts';

const format = z.strictObject({
  /** The address of the page after its port, so what a new version puts into that is here too. */
  address: z.string(),
});
const NAME = 'app/last-place.json';
const place = new AtHome(NAME, saved(1, format));

/** None before the first time, and while nobody can read it. */
export const lastPlaceOn = (home: string): string | undefined => place.tried(home).saved?.address;

/** While everything else goes on. Whoever asks waits until the one before is saved. */
export async function keepPlace(home: string, address: string): Promise<void> {
  // Nobody would miss one that can't be read, or know why the app no longer remembers anything
  if (place.tried(home).why !== undefined) rmSync(join(home, MADE, NAME));
  await place.changeAside(home, () => Promise.resolve({ address }));
}
