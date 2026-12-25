/** Measures the files that records list. It takes too long for an answer to wait, so whoever keeps a project open does it bit by bit. */
import { Folders } from '#backend/files/folders.ts';
import { type FileType, typeOf, workingCode } from '#backend/files/file-type.ts';
import type { Database } from './database.ts';
import type { Installed } from './from.ts';
import { type Found, found, type Known } from './found.ts';
import { measuredOf } from './measured.ts';
import { newVersion } from './notes.ts';
import { keepWrong } from './notices.ts';

export { forget } from './measured.ts';

/** How many files it looks for at once. */
const MANY = 200;
/** How often it says what it found, in milliseconds. */
const OFTEN = 1000;

function save(db: Database, all: readonly Found[]): void {
  if (all.length === 0) return;
  db.change(() => {
    for (const { mark, type, said } of all)
      db.run(
        'insert or replace into measured values (?, ?, ?, ?, ?)',
        mark,
        type.id,
        type.extension,
        type.version,
        JSON.stringify(said),
      );
    // No list depends on it, so no item is another one now
    if (all.some(({ said }) => Object.keys(said).length > 0)) newVersion(db, new Set());
  });
}

/** Each step takes a moment. At the end it says whether every file has been measured. */
export function* measuring(db: Database, root: string, { extensions, types }: Installed): Generator<void, boolean> {
  const folders = new Folders(root, extensions);
  const used = new Set<FileType>();
  let isAll = true;
  let all: Found[] = [];
  let said = performance.now();
  for (let last = ''; ;) {
    const known = db.all<Known>(
      "select place, size, changed, found->>'$.sha256' from media where place > ? and found is not null order by place limit ?",
      last,
      MANY,
    );
    if (known.length === 0) break;
    for (const one of known) {
      const [place, , , mark] = one;
      last = place;
      const type = typeOf(types, place);
      if (type && type.missing.length > 0) used.add(type);
      if (!type || measuredOf(db, mark, type)) continue;
      used.add(type);
      if (type.code() === 'coming') isAll = false;
      const code = workingCode(type);
      if (!code) continue;
      const now = found(folders, one, { type, code });
      if (now) all.push(now);
      else isAll = false;
      yield;
    }
    if (performance.now() - said > OFTEN) {
      save(db, all);
      [all, said] = [[], performance.now()];
    }
    yield;
  }
  save(db, all);
  if (![...used].some((type) => type.code() === 'coming')) keepWrong(db, used);
  return isAll;
}
