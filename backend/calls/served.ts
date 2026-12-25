import type { Now } from '#backend/cache/now.ts';
import { fileAt, listing } from '#backend/cache/stored.ts';
import type { Here } from './here.ts';

/** A file somebody may have, as it was when glop last looked. */
export interface Served {
  readonly bytes: number;
  readonly changed: number;
  readonly mark: string | undefined;
}

/** None for one that no record lists, also when it lies in the project. */
function servedIn({ db }: Now, path: string): Served | undefined {
  const seen = listing(db, path).length > 0 ? fileAt(db, path) : undefined;
  return seen && { bytes: seen.bytes, changed: seen.changed, mark: seen.found?.sha256 };
}

/** What is known about a file that is on its way to the page. When it isn't as `isSame` finds it, glop looks once more. */
export async function served(
  here: Here,
  project: string,
  path: string,
  isSame: (known: Served) => boolean,
): Promise<Served | undefined> {
  const known = await here.ask(project, (now) => servedIn(now, path));
  if (known && isSame(known)) return known;
  await here.look(project);
  const again = await here.ask(project, (now) => servedIn(now, path));
  return again && isSame(again) ? again : undefined;
}
