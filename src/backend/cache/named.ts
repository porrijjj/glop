/** Finds a record by what somebody calls it. */
import { plain, wordsIn } from '#backend/rules/names.ts';
import { hasType } from '#backend/rules/definitions.ts';
import { isWhole, ownId } from '#backend/rules/whole-ids.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import { recordIn } from '#calls/shapes/record-link.ts';
import type { Database } from './database.ts';
import { couldBe, type Kind } from './item.ts';
import { isNoneOf, noneFound } from './none-found.ts';
import { Refused } from './refused.ts';

interface Unread {
  readonly name: string;
  readonly row: { readonly problems?: readonly Sentence[] };
}
type Row = readonly [item: number, id: string, name: string, type: string | null, kind: Kind];

/** More would not help anybody to choose. */
const MOST = 20;

/** Only records of some types, or of all. One that nobody can read counts too, or somebody would get another one instead. */
const isOne = (types: readonly string[] | undefined, [, , , type, kind]: Row) =>
  types === undefined || (type === null ? couldBe(kind) : [type]).some((one) => hasType(types, one));

/** What to say of one that nobody can read. */
export const whyUnread = ({ name, row }: Unread): Sentence =>
  within(row.problems?.[0] ?? '', (why) => `${name} cannot be read. Fix this first: ${why}`);

/** Whether one has exactly this name. */
export const isName = (db: Database, called: string, types: readonly string[]): boolean =>
  db
    .all<Row>(
      "select n, id, name, type, kind from items where name = ? collate nocase and kind not in ('activity', 'deleted')",
      called,
    )
    .some((row) => isOne(types, row));

/** All that somebody can mean, and the `other` one that is of none of these types. */
function matching(
  db: Database,
  called: string,
  types?: readonly string[],
): { found: readonly Row[]; other?: Row | undefined } {
  const [exact] = db.all<Row>(
    "select n, id, name, type, kind from items where id = ? and kind not in ('activity', 'deleted')",
    recordIn(called),
  );
  if (exact && isOne(types, exact)) return { found: [exact] };
  const all = db.all<Row>(
    "select n, id, name, type, kind from items where kind not in ('activity', 'deleted') order by sort, id",
  );
  const rows = all.filter((row) => isOne(types, row));
  const words = wordsIn(called);
  const isLike = ([, id, name]: Row) =>
    words.length > 0 && words.every((word) => plain(`${id} ${name}`).includes(word));
  const isNamed = ([, , name]: Row) => words.length > 0 && plain(name) === plain(called);
  const named = rows.filter(isNamed);
  // Among what extensions and the project bring, the ID that they have there is exact. Any other record can fit it as well
  const isOwn = ([, id]: Row) => isWhole(id) && ownId(id) === called;
  const hasOwn = rows.some(isOwn);
  const found =
    named.length > 0 ? named : rows.filter((row) => isOwn(row) || (isLike(row) && !(hasOwn && isWhole(row[1]))));
  return { found, other: exact ?? all.find(isNamed) ?? all.find(isOwn) };
}

/** The number of the one record with this ID or name, or of the only one that has all these words in them. `whyNot` says why another one with that name can't be it, by its type if anybody can read that. */
export function recordNamed(
  db: Database,
  called: string,
  types?: readonly string[],
  whyNot: (name: string, type: string | null) => string = (name) => isNoneOf(name, types),
): number {
  const { found, other } = matching(db, called, types);
  const [first, ...others] = found;
  if (!first) {
    if (other) throw new Refused(whyNot(other[2], other[3]));
    throw new Refused(noneFound(db, called, types));
  }
  if (others.length === 0) return first[0];
  const lines = found.slice(0, MOST).map(([, id, name]) => `${id} ${name}`);
  throw new Refused([`${called} matches ${found.length} records. Specify one by ID:`, ...lines].join('\n'));
}

/** The same among all records. One of these types counts first, so that no other hides it. */
export const recordRather = (db: Database, called: string, types: readonly string[]): number =>
  recordNamed(db, called, matching(db, called, types).found.length > 0 ? types : undefined);
