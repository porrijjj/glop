/** Measures the files that records list. It takes too long for an answer to wait, so whoever keeps a project open does it bit by bit. */
import { closeSync, fstatSync, openSync } from 'node:fs';
import { contentOf } from '#backend/files/content.ts';
import { Folders } from '#backend/files/folders.ts';
import { type FileType, typeOf } from '#backend/files/file-type.ts';
import { type Measured, measureWith, type TypeCode } from '#backend/files/type-code.ts';
import type { Database } from './database.ts';
import type { Installed } from './from.ts';
import { isListed, measuredOf } from './measured.ts';
import { newVersion } from './notes.ts';
import { Previews } from './previews.ts';

/** How many files it looks for at once. */
const MANY = 200;
/** How often it says what it found, in milliseconds. */
const OFTEN = 1000;

type Known = [place: string, size: number, changed: number, mark: string];

interface By {
  readonly type: FileType;
  readonly code: TypeCode;
}
interface Found extends Pick<By, 'type'> {
  readonly mark: string;
  readonly said: Measured;
}

/** One with nothing to say about it, or that its type stumbles over, has nothing measured. None when nobody can read it, or when it is another file by now. */
function found(folders: Folders, [place, size, changed, mark]: Known, { type, code }: By): Found | undefined {
  let file: number;
  try {
    file = openSync(folders.file(place) ?? '', 'r');
  } catch {
    return undefined;
  }
  try {
    const isSame = () => {
      const now = fstatSync(file);
      return now.size === size && now.mtimeMs === changed;
    };
    const said = isSame() ? (measureWith(code, contentOf(file, size)) ?? {}) : {};
    return isSame() ? { mark, type, said } : undefined;
  } catch (error) {
    if (error instanceof Error && 'errno' in error) return undefined;
    console.error(place, error);
    return { mark, type, said: {} };
  } finally {
    closeSync(file);
  }
}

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
      if (!type || measuredOf(db, mark, type)) continue;
      const code = type.code();
      if (code === 'coming') isAll = false;
      if (typeof code === 'string') continue;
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
  return isAll;
}

/** Forgets what is known about files that no record lists any more. */
export function forget(db: Database, root: string): void {
  new Previews(root).only((mark) => isListed(db, mark));
  db.change(() => {
    db.run("delete from measured where not exists (select 1 from media where found->>'$.sha256' = mark)");
  });
}
