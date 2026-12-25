/** Finds a record by what somebody calls it. */
import type { Database } from './database.ts';
import { Refused } from './refused.ts';

type Row = readonly [item: number, id: string, name: string];

/** The words of a name, however it is written. */
const wordsIn = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
const same = (text: string) => wordsIn(text).join(' ');

/** More would not help anybody to choose. */
const MOST = 20;

/** The number of the one record with this ID or name, or of the only one that has all these words in them. */
export function recordNamed(db: Database, called: string): number {
  const [exact] = db.all<[number]>("select n from items where id = ? and kind <> 'activity'", called);
  if (exact) return exact[0];
  const rows = db.all<[number, string, string]>(
    "select n, id, name from items where kind <> 'activity' order by sort, id",
  );
  const words = wordsIn(called);
  const isLike = ([, id, name]: Row) => words.length > 0 && words.every((word) => same(`${id} ${name}`).includes(word));
  const named = rows.filter(([, , name]) => words.length > 0 && same(name) === same(called));
  const found = named.length > 0 ? named : rows.filter(isLike);
  const [first, ...others] = found;
  if (!first) throw new Refused(`Nothing is called ${called}`);
  if (others.length === 0) return first[0];
  const lines = found.slice(0, MOST).map(([, id, name]) => `${id} ${name}`);
  throw new Refused([`${called} matches ${found.length}, so give the ID of one:`, ...lines].join('\n'));
}
