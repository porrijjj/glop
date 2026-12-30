/** What the cache has of a made-up project after taking it in: a line for each record and event. */
import { join } from 'node:path';
import { Database } from '#backend/cache/database.ts';
import { withNames } from '#backend/cache/said-names.ts';
import { setupIn } from '#backend/cache/setup.ts';
import { takeIn } from '#backend/cache/sample-take.ts';
import { finding } from '#backend/extensions/file-types.ts';
import { folderFor } from '#backend/files/lock.ts';
import { own } from '#scripts/own.ts';
import { installedOf, open } from './open.ts';

interface Item {
  readonly n: number;
  readonly id: string;
  readonly type: string | null;
  readonly name: string;
  readonly sort: string;
  readonly row: string;
  readonly worked: string;
}
const COLUMNS =
  "select json_object('n', n, 'id', id, 'type', type, 'name', name, 'sort', sort, 'row', row, 'worked', worked)";

interface Row {
  readonly problems?: readonly string[];
  readonly stages?: readonly object[];
  readonly text?: string;
}

function lineOf(db: Database, { n, id, type, name, sort, row, worked }: Item): string {
  const facts: Record<string, (string | number)[]> = {};
  const all = 'select property, value from facts where n = ? order by property, place';
  for (const [property, value] of db.all<[string, string | number]>(all, n)) (facts[property] ??= []).push(value);
  const { problems = [], stages, text } = JSON.parse(row) as Row;
  const { refused } = JSON.parse(worked) as { readonly refused: readonly string[] };
  const at = type === 'event' ? sort : undefined;
  return JSON.stringify({ id, type, name, at, text, facts, stages, problems: [...refused, ...problems] });
}

/** `isSettled` says whether taking it in again found nothing new. */
export async function takenIn(name: string) {
  const root = open(name);
  const installed = { ...finding(root, own)(), ...installedOf(name) };
  const db = new Database(join(folderFor(root), 'cache.db')); // where whoever asks about the project finds it
  const version = await takeIn(db, root, installed);
  const setup = setupIn(db, installed);
  const items = db
    .all<[string]>(`${COLUMNS} from items order by id`)
    .map(([one]) => JSON.parse(one) as Item)
    .map((item) => Object.assign(item, { name: withNames(item.name, setup) }));
  const text = items.map((item) => `${lineOf(db, item)}\n`).join('');
  const isSettled = (await takeIn(db, root, installed)) === version;
  db.close();
  return { text, isSettled };
}
