import { expect, test } from 'vitest';
import type { Category } from '#backend/rules/category.ts';
import { atOnce, Database } from './database.ts';
import type { Item, Own } from './item.ts';
import { Keep } from './keep.ts';
import { SETUP } from './sample-extension.ts';

type Held = NonNullable<Own['row']['detail']>[string];
const KINDS: Record<string, Item['kind']> = { user: 'team', asset: 'assets' };
const item = (id: string, type: string, own: Partial<Own>): Item => {
  const kind = KINDS[type] ?? 'brought';
  return {
    id,
    kind,
    type,
    record: id,
    name: id,
    order: id,
    words: [],
    facts: {},
    row: {},
    own: { name: id, row: {}, names: {}, ...own },
  };
};
/** What it sits under, by the property that says so. */
type Above = Readonly<Partial<Record<'tasks/epic' | 'assignee', readonly string[]>>>;
const namesOf = ({ 'tasks/epic': epic = [], assignee = [] }: Above): Own['names'] => ({
  'tasks/epic': { of: 'tasks/epic', all: epic },
  assignee: { of: 'user', all: assignee },
});
const work = (id: string, type: string, category: Category, above: Above, detail: Record<string, Held> = {}) =>
  item(id, type, { names: namesOf(above), row: { status: { id: category, category }, detail } });

const STEPS = [
  { workflowProgress: 'done', by: 'before' },
  { workflowProgress: 'in review', by: 'maker' },
  { workflowProgress: 'needs changes', by: 'maker' },
  { workflowProgress: 'waiting', by: 'next' },
];
const ITEMS = [
  ...['maker', 'next', 'before', 'idle'].map((id) => item(id, 'user', {})),
  work('party', 'tasks/epic', 'in-progress', {}, { comments: [{ resolved: false }, { resolved: true }] }),
  work('eggs', 'tasks/task', 'done', { 'tasks/epic': ['party'] }),
  work('milk', 'tasks/task', 'canceled', { 'tasks/epic': ['party'], assignee: ['idle'] }),
  work(
    'lantern',
    'asset',
    'in-progress',
    { 'tasks/epic': ['party'], assignee: ['maker', 'next', 'before'] },
    { steps: STEPS },
  ),
  work(
    'boat',
    'asset',
    'canceled',
    { assignee: ['idle'] },
    { steps: [{ workflowProgress: 'in progress', by: 'idle' }] },
  ),
];

test('a step counts for whoever works on it, an asset once, and nothing that is over or resolved', () => {
  const db = new Database();
  const keep = new Keep(db, SETUP.calculations);
  for (const one of ITEMS) keep.put(one);
  atOnce(keep.workOut());
  const said = db.all<[string, string, string | number]>(
    `select id, property, value from facts join items using (n)
      where property in ('open-work', 'progress', 'comments', 'user-status', 'works') order by id, property, place`,
  );
  expect(said).toEqual([
    ['before', 'user-status', 'free'],
    ['boat', 'progress', 0],
    ['idle', 'user-status', 'free'],
    ['lantern', 'progress', 0.25],
    ['maker', 'open-work', 1],
    ['maker', 'user-status', 'working'],
    ['maker', 'works', 'lantern'],
    ['next', 'open-work', 1],
    ['next', 'user-status', 'free'],
    ['next', 'works', 'lantern'],
    ['party', 'comments', 1],
    ['party', 'open-work', 1],
    ['party', 'progress', 0.625],
  ]);
  db.close();
});

test('an epic counts how far the work in it is, also when only a step of that moves on', () => {
  const db = new Database();
  const boat = (finished: number) =>
    work(
      'boat',
      'asset',
      'in-progress',
      { 'tasks/epic': ['party'] },
      {
        steps: [...Array.from({ length: finished }, () => 'done'), 'waiting'].map((workflowProgress) => ({
          workflowProgress,
        })),
      },
    );
  const progressWith = (...items: Item[]) => {
    const keep = new Keep(db, SETUP.calculations);
    for (const one of items) keep.put(one);
    atOnce(keep.workOut());
    return db.all("select value from facts join items using (n) where id = 'party' and property = 'progress'").flat();
  };
  const lantern = work(
    'lantern',
    'asset',
    'done',
    { 'tasks/epic': ['party'] },
    { steps: [{ workflowProgress: 'waiting' }] },
  );
  expect(progressWith(work('party', 'tasks/epic', 'in-progress', {}), lantern, boat(3))).toEqual([0.875]);
  expect(progressWith(boat(4))).toEqual([0.9]);
  db.close();
});
