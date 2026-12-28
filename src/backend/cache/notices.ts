/** What somebody has to correct in a project, as far as it was found out before anybody asks. */
import { type FileType, wrongWith } from '#backend/files/file-type.ts';
import type { Look } from '#backend/files/look.ts';
import { sayFolder } from '#backend/files/places.ts';
import { notOpen } from '#backend/files/problems.ts';
import { onPage, type Sentence } from '#backend/rules/sentence.ts';
import { type Database, unpacked } from './database.ts';
import { told } from './made/unreadable.ts';
import { newVersion, note, setNote } from './notes.ts';

interface Wrong {
  /** The ID of the type. */
  readonly type: string;
  readonly why: readonly string[];
}

/** The types of files here that can't be used, so the page shows none of those files. Only measuring them finds out. */
export const wrongTypes = (db: Database): Wrong[] => unpacked<Wrong[]>(note(db, 'wrong-types') ?? '[]');

/** What was found while the project was taken in. */
export const saidNotices = (db: Database): Sentence[] => unpacked<Sentence[]>(note(db, 'notices') ?? '[]');

/** The records that nobody can read. Only their folders can say where they are, since no list by type has them. */
export const unreadNotices = (db: Database): Sentence[] =>
  db
    .all<[string]>("select row from items where kind = 'unread' order by sort, id")
    .flatMap(([row]) => unpacked<{ readonly problems: readonly Sentence[] }>(row).problems);

/** Users who aren't on the team any more and still have work, such as after two branches were merged. */
export const archivedNotices = (db: Database): string[] =>
  db
    .all<[string, string]>(
      `select id, name from items join facts as stands using (n) join facts as work using (n)
        where items.kind = 'team' and stands.property = 'user-status' and stands.value = 'archived'
          and work.property = 'open-work' and work.value > 0
        order by sort, id`,
    )
    .map(
      ([id, name]) =>
        `${name} is archived but still assigned to open work. Run glopper archive-user ${id} to unassign them`,
    );

/** What nobody could look into when the project was taken in, with the code the system gave. */
export const shutIn = (db: Database): Look['shut'] => new Map(unpacked<[string, string][]>(note(db, 'shut') ?? '[]'));

/** The notices about that. Until it can be opened, nobody knows what else is in there. */
export function shutNotices(db: Database): string[] {
  const all = Array.from(shutIn(db), ([folder, code]) => ({ place: sayFolder(folder), why: notOpen(code) }));
  const said = new Set(told(all));
  return saidNotices(db)
    .map(onPage)
    .filter((notice) => said.has(notice));
}

/** `used` are the types of files here that nobody could measure until now, and those that lack a file. */
export function keepWrong(db: Database, used: ReadonlySet<FileType>): void {
  const all = Array.from(used, (type): Wrong => {
    const why = wrongWith(type).map((one) => `Extension ${type.extension} cannot display its files. ${one}`);
    return { type: type.id, why };
  });
  const now = all.filter(({ why }) => why.length > 0).toSorted((a, b) => (a.type < b.type ? -1 : 1));
  if (JSON.stringify(now) === JSON.stringify(wrongTypes(db))) return;
  db.change(() => {
    setNote(db, 'wrong-types', JSON.stringify(now));
    newVersion(db, new Set());
  });
}
