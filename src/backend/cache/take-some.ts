/** Takes in what changed at a few places. */
import { type Names, withThese } from '#backend/files/names.ts';
import { type Asked, asked, compareNamed, isStillSo } from './ask-some.ts';
import { withReal } from './correcting.ts';
import type { Steps } from './database.ts';
import { type Around, type How, onceRead, type Taking } from './how.ts';
import { note, versionOf } from './notes.ts';
import { takingAll } from './take-in-all.ts';
import { takingFew } from './take-in-few.ts';
import { keptAt } from './named-places.ts';
import { marksIn } from './texts.ts';

/** How often it asks again because somebody took in something newer at the same places meanwhile. */
const TRIES = 5;

/** What was taken in: the versions before and after, and every place that this was about. */
export interface Taken {
  readonly before: string;
  readonly version: string;
  readonly names: Names;
}

interface Options {
  /** Hears of it before anybody else can have the cache. */
  readonly onTaken?: (taken: Taken) => void;
  /** Whether nobody goes through everything that is known for it. */
  readonly isFew?: boolean;
}

function* taking(around: Around, its: Asked, { onTaken, isFew = false }: Options): Steps<Taken | 'again' | undefined> {
  const { db } = around;
  const { names } = its;
  if (!isStillSo(db, its)) return 'again';
  compareNamed(db, its);
  if (note(db, 'shut') !== '[]') return undefined;
  const since = versionOf(db);
  // Only now, since an event that somebody corrected was forgotten just before
  const now = withReal(keptAt(db, names), its.found, its.fetched);
  const few = yield* takingFew(around, now, names);
  if (few === undefined && isFew) return undefined;
  const known = few === undefined ? marksIn(db) : undefined;
  const version = known ? yield* takingAll(around, known, withThese({ files: known, shut: new Map() }, now)) : few;
  const taken = { before: since, version: version ?? since, names };
  onTaken?.(taken);
  return taken;
}

/**
 * Takes in what changed at these places, as it is now. When that can matter to more than the records there, it goes through
 * everything that is known. None when only a look at all files can tell what changed, and also when somebody else took in
 * something newer there again and again, or it matters to more and `isFew`. Whoever wanted it has to look again then, so nothing
 * ever stays old without anybody noticing.
 */
export async function takeSome(
  project: Taking,
  wanted: Names,
  how: How,
  options: Options = {},
): Promise<Taken | undefined> {
  const names = new Map(wanted);
  for (let tries = 0; tries < TRIES; tries += 1) {
    const its = await asked(project, how, names);
    if (!its) return undefined;
    if ('late' in its) {
      for (const place of its.late) names.set(place, true);
      continue;
    }
    const { fetched } = its;
    const taken = await onceRead({ db: project.db, how }, its, (contents) =>
      project.db.changing(() => taking({ ...project, contents, fetched }, its, options)),
    );
    if (taken !== 'again') return taken;
  }
  return undefined;
}
