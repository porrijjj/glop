/** Finds a record by what somebody calls it. */
import type { Database } from './database.ts';
import { Refused } from './refused.ts';

type Row = readonly [item: number, id: string, name: string, type: string | null];

/** The words of a name, however it is written. */
const wordsIn = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
const same = (text: string) => wordsIn(text).join(' ');

/** Whether this is what somebody means, however they write it: In review, in-review. */
export const isCalled = (text: string, { id, name }: { readonly id: string; readonly name: string }): boolean =>
  text === id || (wordsIn(text).length > 0 && [id, name].some((one) => same(one) === same(text)));

/** More would not help anybody to choose. */
const MOST = 20;

/** Only records of some types, or of all. */
const isOne = (types: readonly string[] | undefined, type: string | null) =>
  types === undefined || (type !== null && types.includes(type));

/** The number of the one record with this ID or name, or of the only one that has all these words in them. */
export function recordNamed(db: Database, called: string, types?: readonly string[]): number {
  const [exact] = db.all<Row>("select n, id, name, type from items where id = ? and kind <> 'activity'", called);
  if (exact && isOne(types, exact[3])) return exact[0];
  const all = db.all<Row>("select n, id, name, type from items where kind <> 'activity' order by sort, id");
  const rows = all.filter(([, , , type]) => isOne(types, type));
  const words = wordsIn(called);
  const isLike = ([, id, name]: Row) => words.length > 0 && words.every((word) => same(`${id} ${name}`).includes(word));
  const isNamed = ([, , name]: Row) => words.length > 0 && same(name) === same(called);
  const named = rows.filter(isNamed);
  const found = named.length > 0 ? named : rows.filter(isLike);
  const [first, ...others] = found;
  if (!first) {
    const other = exact ?? all.find(isNamed);
    throw new Refused(other ? `${other[2]} is not an ${types?.join(' or an ')}` : `Nothing is called ${called}`);
  }
  if (others.length === 0) return first[0];
  const lines = found.slice(0, MOST).map(([, id, name]) => `${id} ${name}`);
  throw new Refused([`${called} matches ${found.length}, so give the ID of one:`, ...lines].join('\n'));
}
