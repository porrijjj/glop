/** Measures the files that records list. It takes too long for an answer to wait, so whoever keeps a project open does it bit by bit. */
import { type FileType, typeOf, workingCode } from '#backend/files/file-type.ts';
import { isSame } from '#backend/files/look.ts';
import { type Listed, withBrought } from '#backend/storage/brought.ts';
import { answered, type Database, type Steps } from './database.ts';
import { type Found, found, type Unmeasured } from './found.ts';
import type { Taking } from './how.ts';
import { measuredOf } from './measured.ts';
import { newVersion } from './notes.ts';
import type { Now } from './now.ts';
import { keepWrong } from './notices.ts';

export { forget } from './measured.ts';
export { keepWebsites, type Website } from './websites.ts';

/** How many files it looks for at once. */
const MANY = 200;
/** For how many of them it asks at once where they are. */
const FEW = 20;
/** How often it says what it found, in milliseconds. */
const OFTEN = 1000;

function save(db: Database, all: readonly Found[]): void {
  if (all.length === 0) return;
  db.change(() => {
    for (const { mark, type, said } of all)
      db.run('insert or replace into measured values (?, ?, ?, ?)', mark, type.id, type.version, JSON.stringify(said));
    // No list depends on it, so no item is another one now
    newVersion(db);
  });
}

type Known = [place: string, size: number, changed: number, mark: string];

/** Leaves out each that nobody can read, or that is another file by now. */
function* measureSome(files: Listed, some: readonly Unmeasured[]): Steps<Found[]> {
  const real = yield* answered(files.real(some.map(({ place }) => place)));
  const all: { readonly one: Unmeasured; readonly now: Found }[] = [];
  for (const one of some) {
    const file = real.get(one.place);
    const now = typeof file === 'string' ? found(one, file) : undefined;
    if (now) all.push({ one, now });
    yield;
  }
  const marks = yield* answered(files.listed(all.map(({ one }) => one.place)));
  return all.flatMap(({ one, now }) => {
    const mark = marks.get(one.place);
    return mark && !('code' in mark) && isSame(one, mark) ? now : [];
  });
}

/** Each step takes a moment, or waits for an answer. At the end it says whether every file has been measured. */
export function* measuring(
  { db, types }: Pick<Now, 'db' | 'types'>,
  { storage, installed }: Pick<Taking, 'storage' | 'installed'>,
): Steps<boolean> {
  const files = withBrought(storage, installed.extensions);
  const used = new Set<FileType>();
  let isAll = true;
  let all: Found[] = [];
  let said = performance.now();
  for (let last = ''; ;) {
    const known = db.all<Known>(
      "select place, size, changed, found->>'$.sha256' from media where place > ? and found is not null and found->>'$.toDownload' is null order by place limit ?",
      last,
      MANY,
    );
    if (known.length === 0) break;
    const left: Unmeasured[] = [];
    for (const [place, size, changed, mark] of known) {
      last = place;
      const type = typeOf(types, place);
      if (type && type.missing.length > 0) used.add(type);
      if (!type || measuredOf(db, mark, type)) continue;
      used.add(type);
      if (type.code() === 'coming') isAll = false;
      const code = workingCode(type);
      if (!code) continue;
      left.push({ place, size, changed, mark, type, code });
    }
    for (let from = 0; from < left.length; from += FEW) {
      const some = left.slice(from, from + FEW);
      const now = yield* measureSome(files, some);
      if (now.length < some.length) isAll = false;
      all.push(...now);
      if (performance.now() - said <= OFTEN) continue;
      save(db, all);
      [all, said] = [[], performance.now()];
    }
    yield;
  }
  save(db, all);
  if (![...used].some((type) => type.code() === 'coming')) keepWrong(db, used);
  return isAll;
}
