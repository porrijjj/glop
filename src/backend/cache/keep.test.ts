import { expect, test } from 'vitest';
import { Database } from './database.ts';
import type { Item } from './item.ts';
import { Keep } from './keep.ts';
import { linkFacts } from './link-names.ts';
import { Random } from './random.ts';
import { setupWith } from './sample-extension.ts';

const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '300' } = process.env;

const random = new Random(Number(GLOPPER_SEED));
const IDS = ['ann', 'bo', 'cy', 'eggs', 'milk', 'flour', 'lantern', 'ginger'];

const WORK = ['epic', 'task', 'asset'] as const;
const SAVED = { epic: 'saved', task: 'saved', asset: 'saved' } as const;
/** Glopper's own, and more of every kind that ask about those and about one another. */
const { calculations, notices } = setupWith([
  { id: 'keeps', name: 'Keeps', kind: 'record', of: ['user', 'asset'], types: SAVED, several: [...WORK] },
  { id: 'size', name: 'Size', kind: 'number', types: SAVED },
  {
    id: 'read',
    name: 'Read',
    kind: 'link',
    types: { epic: 'saved', task: { values: { through: 'epic', property: 'read' } } },
  },
  {
    id: 'kept',
    name: 'Kept',
    kind: 'number',
    types: {
      user: { count: { by: 'keeps', filter: { 'status-category': 'open' } } },
      asset: { count: { by: 'keeps' } },
    },
  },
  {
    id: 'finished',
    name: 'Finished',
    kind: 'share',
    types: { user: { share: { by: 'keeps', done: { 'epic-status': 'done' } } } },
  },
  {
    id: 'epic-status',
    name: 'Status of epic',
    kind: 'choice',
    several: ['asset'],
    types: {
      task: { values: { through: 'epic', property: 'status' } },
      asset: { values: { through: 'epic', property: 'status' } },
    },
  },
  {
    id: 'keepers',
    name: 'Keepers',
    kind: 'user',
    several: ['epic', 'user'],
    types: {
      epic: { values: { by: 'epic', property: 'assignee' } },
      user: { values: { by: 'assignee', property: 'keepers' } },
    },
  },
  {
    id: 'sizes',
    name: 'Sizes',
    kind: 'number',
    several: ['user'],
    types: { user: { values: { by: 'keepers', property: 'size' } } },
  },
  {
    id: 'unanswered',
    name: 'Unanswered',
    kind: 'share',
    types: { task: { share: { in: 'comments', done: { resolved: true } } } },
  },
]);
const some = (field: string, from: readonly string[]) =>
  random.below(3) === 0 ? {} : { [field]: random.one([...from, 'gone']) };

/** Anybody can name anybody, also themselves, so there are loops and names of the wrong type. */
function anItem(id: string): Item {
  const name = `${id} ${random.below(2)}`;
  const isUser = random.below(8) > 0 === IDS.indexOf(id) < 3;
  const type = isUser ? 'user' : random.one(['epic', 'task', 'asset']);
  const category = random.one(['to-do', 'in-progress', 'done', 'canceled'] as const);
  const at = `2026-01-0${1 + random.below(9)}T10:00:00.000Z`;
  const comments = [{ resolved: random.below(2) === 0 }];
  const steps = [{ workflow: random.one(['done', 'in progress', 'waiting']), ...some('by', IDS.slice(0, 3)) }];
  const link = `https://example.org/${random.below(3)}`;
  const names = isUser
    ? some('manager', IDS.slice(0, 3))
    : { ...some('assignee', IDS), ...(type === 'asset' ? some('epics', IDS) : some('epic', IDS)) };
  const held = [random.one([...IDS, 'gone']), random.one(IDS)];
  const refers = [{ property: 'keeps', called: 'Keeps', of: ['user', 'asset'], others: false, all: held }];
  const status = isUser ? {} : { status: { id: category, category }, at, detail: { comments, steps } };
  return {
    id,
    kind: 'tasks',
    type,
    record: id,
    name,
    order: name,
    words: [],
    facts: isUser
      ? {}
      : {
          status: random.one(['to-do', 'doing', 'done']),
          size: 1 + random.below(3),
          ...linkFacts('read', type === 'epic' ? [link] : []),
        },
    row: {},
    own: { name, row: status, names, ...(type === 'asset' && some('origin', IDS)), ...(!isUser && { refers }) },
  };
}

const all = (db: Database) => ({
  items: db.all('select id, worked from items order by id'),
  facts: db.all('select id, property, place, value from facts join items using (n) order by id, property, place'),
});

/** Puts one in, or takes one out. */
function change(keep: Keep, items: Map<string, Item>): void {
  const id = random.one(IDS);
  if (random.below(6) === 0) {
    items.delete(id);
    keep.only(id, new Set());
    return;
  }
  const item = anItem(id);
  items.set(id, item);
  keep.put(item);
}

/** Somebody can add or take out a definition at any time. */
const defined = (now: typeof calculations) =>
  random.below(5) === 0 ? calculations.filter(() => random.below(4) > 0) : now;

test('nothing is wrong with these definitions', () => {
  expect(notices).toEqual([]);
});

test('one change comes to the same as working out everything', () => {
  const db = new Database();
  const items = new Map<string, Item>();
  let used = calculations;
  for (let n = 0; n < Number(GLOPPER_ROUNDS); n += 1) {
    used = defined(used);
    const keep = new Keep(db, used);
    for (let more = random.below(2); more >= 0; more -= 1) change(keep, items);
    keep.workOut();
    const fresh = new Database();
    const whole = new Keep(fresh, used);
    for (const item of items.values()) whole.put(item);
    whole.workOut();
    expect(all(db)).toEqual(all(fresh));
    fresh.close();
  }
  db.close();
});
