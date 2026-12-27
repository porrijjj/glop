import { afterAll, expect, test } from 'vitest';
import { remove } from '#backend/files/sample.ts';
import { Columns } from './columns.ts';
import { Database } from './database.ts';
import { Gathered } from './gathered.ts';
import { List } from './list.ts';
import { RandomProject } from './sample.ts';
import { INSTALLED, collections } from './sample-extension.ts';
import { tabFrom } from './tabs.ts';
import { takeIn } from './take-in.ts';

/** Other numbers try more: `GLOPPER_SEED=3 GLOPPER_ROUNDS=80 npx vitest run src/backend/cache`. */
const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '10' } = process.env;

const project = new RandomProject(Number(GLOPPER_SEED));
const db = new Database();
afterAll(() => {
  db.close();
  remove(project.root);
});

/** All that a cache has, without the numbers it gives by itself. */
const everything = (own: Database) => ({
  items: own.all('select id, kind, type, record, name, called, sort, said, row, own, worked from items order by id'),
  facts: own.all('select id, property, place, value from facts join items using (n) order by id, property, place'),
  notices: own.all("select value from notes where name = 'notices'"),
});

const TABS = [
  { id: 'work', name: 'Work', data: 'work', group: 'status', nest: ['epic', 'records'] },
  { id: 'activity', name: 'Activity', data: 'activity', group: 'by' },
  { id: 'assigned', name: 'Assigned', data: 'activity', group: 'assignee' },
];

/** Two lists the way they look, with their headings. */
const lists = (columns: Columns) =>
  TABS.map((saved) => {
    const collection = collections.all.get(saved.data);
    if (!collection) throw new Error(`there is no ${saved.data}`);
    const list = new List(new Gathered(columns, collection, tabFrom(saved, collections.ids)), {
      view: { lines: 'groups', nests: true },
    });
    return list.headings([]).map(({ key, count, depth, item, lines }) => ({
      heading: [key, count, depth, columns.id(item ?? -1)],
      lines: lines.map((line) => [columns.id(line.item), line.depth]),
    }));
  });

test('after any changes a cache is the same as one made from nothing', () => {
  takeIn(db, project.root, INSTALLED());
  const columns = new Columns(db);
  for (let n = 1; n <= Number(GLOPPER_ROUNDS); n += 1) {
    for (let more = n % 3; more >= 0; more -= 1) project.change();
    const version = takeIn(db, project.root, INSTALLED());
    expect(takeIn(db, project.root, INSTALLED())).toBe(version); // nothing changed
    const fresh = new Database();
    takeIn(fresh, project.root, INSTALLED());
    expect(everything(db)).toEqual(everything(fresh));
    columns.refresh();
    expect(lists(columns)).toEqual(lists(new Columns(fresh)));
    fresh.close();
  }
}, 120_000);
