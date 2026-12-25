/** What the cache keeps of one item besides what lists need, as it was put in. */
import { type Database, type Fact, unpacked } from './database.ts';
import type { Happening } from './activity/event.ts';
import type { Found } from '#backend/rules/disk.ts';
import type { Worked } from './worked-out.ts';

/** What records show. Each kind has only some of it. */
interface RecordRow {
  readonly about?: string;
  /** The folder of its saved files. Left out for what isn't saved in one of its own. */
  readonly place?: string;
  /** Where the files are that it lists. Left out while nobody knows. */
  readonly folder?: string;
  readonly stages?: readonly {
    readonly id: string;
    readonly workflow?: string;
    readonly planned: number;
    readonly finished: number;
  }[];
  readonly fork?: { readonly name: string; readonly stage: string };
  /** The addresses behind values, by their property. */
  readonly links?: Readonly<Record<string, string>>;
  readonly face?: { readonly letters: string; readonly color: string; readonly shape: 'circle' | 'square' };
  readonly problems?: readonly string[];
}
export type EventRow = Pick<
  Happening,
  'who' | 'whom' | 'status' | 'workflow' | 'text' | 'files' | 'results' | 'beside' | 'comment'
>;

interface Stored {
  readonly id: string;
  readonly type: string | undefined;
  /** The record an event happened to. */
  readonly record: string;
  readonly name: string;
  /** When an event happened. */
  readonly order: string;
  readonly refused: readonly string[];
}

const COLUMNS = 'id, type, record, name, sort, row, worked';
type Row = [id: string, type: string | null, record: string, name: string, order: string, row: string, worked: string];

function stored([id, type, record, name, order, , worked]: Row): Stored {
  const { refused } = unpacked<Worked>(worked);
  return { id, type: type ?? undefined, record, name, order, refused };
}

export type StoredRecord = Stored & { readonly row: RecordRow };
export type StoredEvent = Stored & { readonly row: EventRow };

const recordFrom = (row: Row): StoredRecord => ({ ...stored(row), row: unpacked(row[5]) });
const eventFrom = (row: Row): StoredEvent => ({ ...stored(row), row: unpacked(row[5]) });

/** One that a list has, by its number. */
export const recordAt = (db: Database, item: number): StoredRecord =>
  recordFrom(one(db.all<Row>(`select ${COLUMNS} from items where n = ?`, item)));
export const eventAt = (db: Database, item: number): StoredEvent =>
  eventFrom(one(db.all<Row>(`select ${COLUMNS} from items where n = ?`, item)));

function one(rows: readonly Row[]): Row {
  const [row] = rows;
  if (!row) throw new Error('a list has an item that is gone');
  return row;
}

/** The number of a record, if there is one with this ID. */
export const itemOf = (db: Database, id: string): number | undefined => {
  const [row] = db.all<[number]>("select n from items where id = ? and kind <> 'activity'", id);
  return row?.[0];
};

/** Every value of an item, by its property. */
export function factsOf(db: Database, item: number): ReadonlyMap<string, readonly Fact[]> {
  const facts = new Map<string, Fact[]>();
  for (const [property, value] of db.all<[string, Fact]>(
    'select property, value from facts where n = ? order by property, place',
    item,
  )) {
    const own = facts.get(property);
    if (own) own.push(value);
    else facts.set(property, [value]);
  }
  return facts;
}

/** A file as it was last seen. */
export interface SeenFile {
  readonly bytes: number;
  /** When somebody last changed it. */
  readonly changed: number;
  /** None while nobody could look into it. */
  readonly found: Found | undefined;
}

/** None when it isn't there, or no record shows it. */
export function fileAt(db: Database, place: string): SeenFile | undefined {
  const [row] = db.all<[number | null, number | null, string | null]>(
    'select size, changed, found from media where place = ?',
    place,
  );
  const [bytes = null, changed = null, found = null] = row ?? [];
  if (bytes === null || changed === null || bytes < 0) return undefined;
  return { bytes, changed, found: found === null ? undefined : unpacked<Found>(found) };
}

/** The records that list a file, or whose history does. A link goes by its address. */
export const listing = (db: Database, place: string): string[] =>
  db.all<[string]>('select record from listed where place = ? order by record', place).map(([record]) => record);

/** The comments on a file of a step, the oldest first. */
export const commentsAbout = (db: Database, record: string, step: string, path: string): StoredEvent[] =>
  db
    .all<Row>(
      `select ${COLUMNS} from items where record = ? and kind = 'activity'
        and row->>'$.comment.file.step' = ? and row->>'$.comment.file.path' = ? order by sort, id`,
      record,
      step,
      path,
    )
    .map(eventFrom);

/** The replies to a comment, the oldest first. */
export const repliesTo = (db: Database, record: string, comment: string): StoredEvent[] =>
  db
    .all<Row>(
      `select ${COLUMNS} from items where record = ? and kind = 'activity' and row->>'$.comment.answers' = ? order by sort, id`,
      record,
      comment,
    )
    .map(eventFrom);
