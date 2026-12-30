/** Finds a record by what somebody calls it. */
import { plain, wordsIn } from '#backend/rules/names.ts';
import { hasType } from '#backend/rules/definitions.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import { recordIn } from '#calls/shapes/record-link.ts';
import type { Database } from './database.ts';
import { couldBe, type Kind } from './item.ts';
import { shutNotices } from './notices.ts';
import { Refused } from './refused.ts';
import type { StoredRecord } from './stored.ts';

type Row = readonly [item: number, id: string, name: string, type: string | null, kind: Kind];

/** More would not help anybody to choose. */
const MOST = 20;

/** Only records of some types, or of all. One that nobody can read counts too, or somebody would get another one instead. */
const isOne = (types: readonly string[] | undefined, [, , , type, kind]: Row) =>
  types === undefined || (type === null ? couldBe(kind) : [type]).some((one) => hasType(types, one));

/** What to say of one that nobody can read. */
export const whyUnread = ({ name, row }: Pick<StoredRecord, 'name' | 'row'>): Sentence =>
  within(row.problems?.[0] ?? '', (why) => `${name} cannot be read. Fix this first: ${why}`);

/** The IDs of every record of these types, in the order of their names. */
export const recordsOf = (db: Database, types: readonly string[]): string[] =>
  db
    .all<[string, string]>(
      "select id, type from items where type is not null and kind not in ('activity', 'deleted') order by sort, id",
    )
    .flatMap(([id, type]) => (hasType(types, type) ? [id] : []));

const isNoneOf = (name: string, types: readonly string[] = []) => `${name} is not ${types.map(aRecord).join(' or ')}`;

/** The number of the one record with this ID or name, or of the only one that has all these words in them. `whyNot` says why another one with that name can't be it. */
export function recordNamed(
  db: Database,
  called: string,
  types?: readonly string[],
  whyNot: (name: string) => string = (name) => isNoneOf(name, types),
): number {
  const [exact] = db.all<Row>(
    "select n, id, name, type, kind from items where id = ? and kind not in ('activity', 'deleted')",
    recordIn(called),
  );
  if (exact && isOne(types, exact)) return exact[0];
  const all = db.all<Row>(
    "select n, id, name, type, kind from items where kind not in ('activity', 'deleted') order by sort, id",
  );
  const rows = all.filter((row) => isOne(types, row));
  const words = wordsIn(called);
  const isLike = ([, id, name]: Row) =>
    words.length > 0 && words.every((word) => plain(`${id} ${name}`).includes(word));
  const isNamed = ([, , name]: Row) => words.length > 0 && plain(name) === plain(called);
  const named = rows.filter(isNamed);
  const found = named.length > 0 ? named : rows.filter(isLike);
  const [first, ...others] = found;
  if (!first) {
    const other = exact ?? all.find(isNamed);
    if (other) throw new Refused(whyNot(other[2]));
    throw new Refused([`No record matching ${called}`, ...shutNotices(db)].join('\n'));
  }
  if (others.length === 0) return first[0];
  const lines = found.slice(0, MOST).map(([, id, name]) => `${id} ${name}`);
  throw new Refused([`${called} matches ${found.length} records. Specify one by ID:`, ...lines].join('\n'));
}
