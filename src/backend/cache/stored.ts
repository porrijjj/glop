/** What the cache keeps of one item besides what lists need, as it was put in. */
import { type Database, unpacked } from './database.ts';
import type { Happening } from './activity/event.ts';
import type { Found } from '#backend/rules/disk.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { Sentence } from '#backend/rules/sentence.ts';
import type { CoverFile } from './made/cover.ts';
import type { Worked } from './worked-out.ts';

/** What records show. Each kind has only some of it. */
interface Shows {
  readonly about?: string;
  /** The folder of its saved files. Left out for what isn't saved in one of its own. */
  readonly place?: string;
  /** Where the files are that it lists, which for work without stages is its own folder. Left out while nobody knows. */
  readonly folder?: string;
  readonly stages?: readonly {
    readonly id: string;
    readonly workflowProgress?: string;
    readonly planned: number;
    readonly finished: number;
  }[];
  readonly face?: {
    readonly letters: string;
    readonly color: string;
    readonly shape: 'circle' | 'square';
    readonly userType: string;
  };
  /** The IDs of the extensions that it names, whether or not anybody has them. */
  readonly extensions?: readonly string[];
  readonly problems?: readonly Sentence[];
  readonly cover?: CoverFile;
  /** What a validation or a tool lists. The files of any other record are in its saved ones. */
  readonly files?: readonly (ListedFile | string)[];
}
export type EventRow = Pick<
  Happening,
  | 'who'
  | 'set'
  | 'status'
  | 'workflowProgress'
  | 'text'
  | 'files'
  | 'made'
  | 'results'
  | 'overridden'
  | 'beside'
  | 'comment'
> & {
  /** When it happened, if its place among the others says something else. */
  readonly at?: string;
};

interface Stored {
  readonly id: string;
  readonly type: string | undefined;
  /** The record an event happened to. */
  readonly record: string;
  readonly name: string;
  /** When an event happened, as far as its place among the others says. */
  readonly order: string;
  readonly refused: readonly string[];
}

export const RECORD_COLUMNS = 'id, type, record, name, sort, row, worked';
export type RecordRow = [
  id: string,
  type: string | null,
  record: string,
  name: string,
  order: string,
  row: string,
  worked: string,
];

function stored([id, type, record, name, order, , worked]: RecordRow): Stored {
  const { refused } = unpacked<Worked>(worked);
  return { id, type: type ?? undefined, record, name, order, refused };
}

export type StoredRecord = Stored & { readonly row: Shows };
export type StoredEvent = Stored & { readonly row: EventRow };

export const recordFrom = (row: RecordRow): StoredRecord => ({ ...stored(row), row: unpacked(row[5]) });
const eventFrom = (row: RecordRow): StoredEvent => ({ ...stored(row), row: unpacked(row[5]) });

export function eventAt(db: Database, item: number): StoredEvent {
  const [row] = db.all<RecordRow>(`select ${RECORD_COLUMNS} from items where n = ?`, item);
  if (!row) throw new Error('a list has an event that is gone');
  return eventFrom(row);
}

/** What happened to a record, by the ID it is saved under. */
export function eventNamed(db: Database, record: string, id: string): StoredEvent | undefined {
  const [row] = db.all<RecordRow>(`select ${RECORD_COLUMNS} from items where id = ?`, `${record}/${id}`);
  return row && eventFrom(row);
}

/** A file as it was last seen. */
export interface SeenFile {
  readonly bytes: number;
  /** When somebody last changed it. */
  readonly changed: number;
  /** None while nobody could look into it. */
  readonly found: Found | undefined;
}

/** None when it isn't there, or no record shows it. One in a folder that this computer doesn't have `isAway`. */
export function fileAt(db: Database, place: string): SeenFile | undefined {
  const [row] = db.all<[number | null, number | null, string | null]>(
    'select size, changed, found from media where place = ?',
    place,
  );
  const [bytes = null, changed = null, found = null] = row ?? [];
  const what = found === null ? undefined : unpacked<Found>(found);
  if (what?.isAway === true) return { bytes: 0, changed: 0, found: what };
  return bytes === null || changed === null || bytes < 0 ? undefined : { bytes, changed, found: what };
}

/** How many bytes all of these have together, as far as they are there. */
export const sizeOf = (db: Database, places: readonly string[]): number =>
  db
    .all<[number | null]>(
      'select sum(max(size, 0)) from media where place in (select value from json_each(?))',
      JSON.stringify(places),
    )
    .reduce((sum, [size]) => sum + (size ?? 0), 0);

/** The records that list a file, or whose history does. A link goes by its address. */
export const listing = (db: Database, place: string): string[] =>
  db.all<[string]>('select record from listed where place = ? order by record', place).map(([record]) => record);

/** The comments on a file of a step, the oldest first. */
export const commentsAbout = (db: Database, record: string, step: string, path: string): StoredEvent[] =>
  db
    .all<RecordRow>(
      `select ${RECORD_COLUMNS} from items where record = ? and kind = 'activity'
        and row->>'$.comment.file.step' = ? and row->>'$.comment.file.path' = ? order by sort, id`,
      record,
      step,
      path,
    )
    .map(eventFrom);

/** The questions of a user that nobody has closed, the oldest first. */
export const openQuestions = (db: Database, user: string): StoredEvent[] =>
  db
    .all<RecordRow>(
      `select ${RECORD_COLUMNS} from items where n in (
        select n from facts as asks where kind = 'activity' and property = 'question' and value <> 'closed' and exists (
          select 1 from facts where kind = 'activity' and property = 'by' and n = asks.n and value = ?
        )
      ) order by sort, id`,
      user,
    )
    .map(eventFrom);

/** The replies to a comment, the oldest first. */
export const repliesTo = (db: Database, record: string, comment: string): StoredEvent[] =>
  db
    .all<RecordRow>(
      `select ${RECORD_COLUMNS} from items where record = ? and kind = 'activity' and row->>'$.comment.answers' = ? order by sort, id`,
      record,
      comment,
    )
    .map(eventFrom);

/** Everything that anybody wrote, the oldest first: comments, replies, and notes of a new status. What was deleted isn't there. */
export const written = (db: Database): { readonly item: number; readonly id: string }[] =>
  db
    .all<[item: number, id: string]>(
      `select n, id from items where n in (
        select n from facts where kind = 'activity' and property = 'kind' and value in ('comment', 'moved', 'review')
      ) and (row->>'$.text' is not null or row->'$.comment' is not null) order by sort, id`,
    )
    .map(([item, id]) => ({ item, id }));

/**
 * Who had some work right before something happened there: whoever it was given to last, or else who added it. Where it goes
 * through stages, each of them has somebody of its own, so there it is whoever did something last.
 */
export function whoHad(db: Database, { record, order }: Pick<Stored, 'record' | 'order'>): string | undefined {
  const before = db.all<[kind: string, given: string | null, by: string | null]>(
    `select facts.value, row->>'$.set.facts.assignee[0]', coalesce(row->>'$.who.user', row->>'$.who.name')
      from items join facts on facts.n = items.n and facts.property = 'kind'
      where record = ? and items.kind = 'activity' and sort < ?
        and facts.value in ('plan', 'assigned', 'moved', 'review', 'updated') order by sort, id`,
    record,
    order,
  );
  const [isStaged] = db.all("select 1 from items where id = ? and row->'$.stages' is not null", record);
  if (isStaged) return before.findLast(([, , by]) => by !== null)?.[2] ?? undefined;
  const given = before.findLast(([kind]) => kind === 'assigned')?.[1];
  return given ?? before.find(([kind]) => kind === 'plan')?.[2] ?? undefined;
}
