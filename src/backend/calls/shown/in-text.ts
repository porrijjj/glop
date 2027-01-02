/** The files that a text names, so whoever shows the text can show them at their place in it. */
import { guideAt } from '#backend/files/mentions.ts';
import { measuredOf } from '#backend/cache/measured.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { placeBeside } from '#backend/files/said-by-file.ts';
import type { File } from './facts.ts';

/** A name can have a sign for numbers in it, but in a link that begins a place in the file. */
const placesOf = (path: string, name: string) =>
  [name, name.replace(/#.*$/u, '')].map((written) => placeBeside(path, written));

/** The first of these places where something is, by the path written in the text. */
const byName = <One>(path: string, names: readonly string[], at: (place: string) => One | undefined) =>
  Object.fromEntries(
    names.flatMap((name) => {
      const [found] = placesOf(path, name).flatMap((place) => at(place) ?? []);
      return found === undefined ? [] : [[name, found] as const];
    }),
  );

/** `at` gives the file at a place, when somebody lists it. */
export function filesIn(
  { db, types, setup }: Now,
  { path, mark }: File,
  at: (place: string) => File | undefined,
): Pick<File, 'shows' | 'leads' | 'guides'> {
  const type = typeOf(types, path);
  const { shows, leads } = (type && mark !== undefined ? measuredOf(db, mark, type) : undefined) ?? {};
  return {
    ...(shows && { shows: byName(path, shows, at) }),
    ...(leads && { leads: byName(path, leads, (place) => fileAt(db, place) && place) }),
    ...(leads && { guides: byName(path, leads, (place) => guideAt(setup.guides, place)?.id) }),
  };
}
