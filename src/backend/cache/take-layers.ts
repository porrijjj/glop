/** Takes in the layers that are due because the work below them changed. */
import { type Steps, unpacked } from './database.ts';
import { Fetched } from './fetched.ts';
import { type Around, type How, onceRead, type Taking } from './how.ts';
import { dueLayers } from './layers.ts';
import { note, versionOf } from './notes.ts';
import { filesOf } from './some.ts';
import { fewIn } from './take-in-few.ts';
import { saved } from './taking.ts';
import type { Taken } from './take-some.ts';

/** So many are taken in at once. Everybody else has a turn after that, and sees those already. */
const MANY = 20;

function* taking(around: Around): Steps<string | undefined> {
  const { db } = around;
  const ids = dueLayers(db, MANY);
  if (ids.length === 0) return undefined;
  const files = filesOf(db, ids);
  const shut = new Map(unpacked<[string, string][]>(note(db, 'shut') ?? '[]'));
  const { records, shared, ...read } = fewIn(around, ids, files, { files, shut });
  yield* records.takeSome(shared);
  return yield* saved(db, records, read, false);
}

/** Takes in some of them, and gives the version with those. None once nothing is due. `onTaken` is that of `takeSome`. */
export function takeLayers(project: Taking, how: How, onTaken: (taken: Taken) => void): Promise<string | undefined> {
  const { db } = project;
  const fetched = new Fetched(project.storage);
  return onceRead({ db, how }, { fetched, needed: [] }, (contents) =>
    db.changing(function* taken() {
      const before = versionOf(db);
      const version = yield* taking({ ...project, contents, fetched });
      if (version !== undefined) onTaken({ before, version, names: new Map() });
      return version;
    }),
  );
}
