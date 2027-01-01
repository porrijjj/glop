import { expect, test } from 'vitest';
import type { Calculation } from './calculation.ts';
import { atOnce, Database } from './database.ts';
import type { Item, Own } from './item.ts';
import { Keep } from './keep.ts';
import { linkFacts } from './link-names.ts';
import { Random } from './random.ts';
import { setupWith } from './sample-extension.ts';

const { GLOPPER_SEED = '7', GLOPPER_ROUNDS = '600' } = process.env;

/** All of them only keep the processor busy, and together they would take too long for one test while others do so too. */
const PARTS = [0, 1, 2, 3, 4, 5];
/** Each part begins with another one. */
let random = new Random(Number(GLOPPER_SEED));
/** One that an extension brings, which other work nests under as under an epic. */
const MENU = 'cakes/menu';
const WORK = ['tasks/epic', 'tasks/task', 'assets/asset', MENU] as const;
const USERS = ['ann', 'bo', 'cy'];
/** What each of the others mostly is, so that most of what they name fits. */
const MOSTLY: Record<string, (typeof WORK)[number]> = {
  eggs: 'tasks/epic',
  milk: 'tasks/epic',
  flour: 'tasks/task',
  lantern: 'assets/asset',
  ginger: 'tasks/task',
  feast: MENU,
};
const IDS = [...USERS, ...Object.keys(MOSTLY)];
const SAVED = { work: 'saved' } as const;
const MENUS: Parameters<typeof setupWith>[1] = [
  {
    id: MENU,
    extension: 'cakes',
    name: 'Menu',
    kind: 'record',
    of: [MENU],
    nests: true,
    types: { work: 'saved', [MENU]: 'itself' },
  },
];
type Definition = Parameters<typeof setupWith>[0][number];
/** More than Glopper's own, of every kind, that ask about those and about one another. */
const OWN: readonly Definition[] = [
  { id: 'keeps', name: 'Keeps', kind: 'record', of: ['user', 'assets/asset'], types: SAVED, several: ['work'] },
  { id: 'friend', name: 'Friend', kind: 'user', others: true, types: SAVED },
  { id: 'size', name: 'Size', kind: 'number', types: SAVED },
  {
    id: 'read',
    name: 'Read',
    kind: 'link',
    types: { 'tasks/epic': 'saved', 'tasks/task': { values: { through: 'tasks/epic', property: 'read' } } },
  },
  {
    id: 'kept',
    name: 'Kept',
    kind: 'number',
    types: {
      user: { count: { by: 'keeps', filter: { 'status-category': 'open' } } },
      'assets/asset': { count: { by: 'keeps' } },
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
    several: ['assets/asset'],
    types: {
      'tasks/task': { values: { through: 'tasks/epic', property: 'status' } },
      'assets/asset': { values: { through: 'tasks/epic', property: 'status' } },
    },
  },
  {
    id: 'keepers',
    name: 'Keepers',
    kind: 'user',
    several: ['tasks/epic', 'user'],
    types: {
      'tasks/epic': { values: { by: 'tasks/epic', property: 'assignee' } },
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
    id: 'held',
    name: 'Held',
    kind: 'record',
    of: ['user', 'assets/asset'],
    several: ['tasks/epic'],
    types: { 'tasks/epic': { values: { by: 'tasks/epic', property: 'keeps' } } },
  },
  {
    id: 'lead',
    name: 'Lead',
    kind: 'user',
    several: ['tasks/task'],
    types: { 'tasks/task': { values: { through: 'tasks/epic', property: 'assignee' } } },
  },
  {
    id: 'led',
    name: 'Led',
    kind: 'number',
    types: {
      user: { count: { by: 'lead' } },
      'tasks/task': { count: { through: 'lead' } },
      'assets/asset': { count: { through: 'friend' } },
    },
  },
  { id: 'inside', name: 'Inside', kind: 'record', of: ['work'], types: SAVED, several: ['assets/asset'] },
  {
    id: 'eaten',
    name: 'Eaten',
    kind: 'share',
    types: {
      'assets/asset': 'saved',
      'tasks/epic': { share: { by: 'inside', done: { 'status-category': 'done' }, property: 'eaten' } },
      'tasks/task': {
        share: {
          by: 'inside',
          filter: { not: { 'status-category': 'canceled' } },
          done: { status: 'done' },
          property: 'eaten',
        },
      },
    },
  },
  {
    id: 'served',
    name: 'Served',
    kind: 'share',
    types: {
      user: { share: { by: 'keeps', done: { 'status-category': 'done' }, property: 'eaten' } },
      'tasks/epic': { share: { through: 'inside', done: { 'status-category': 'done' }, property: 'served' } },
      'assets/asset': { share: { through: 'inside', done: { 'status-category': 'done' }, property: 'served' } },
      'tasks/task': 'saved',
    },
  },
  {
    id: 'unanswered',
    name: 'Unanswered',
    kind: 'share',
    types: { 'tasks/task': { share: { in: 'comments', done: { resolved: true } } } },
  },
];
/** What some of them say after somebody changed that. */
const OTHER: Record<string, Partial<Definition>> = {
  lead: { types: { 'tasks/task': { values: { through: 'tasks/epic', property: 'keepers' } } } },
  led: { types: { user: { count: { by: 'keepers' } }, 'tasks/task': { count: { through: 'tasks/epic' } } } },
  sizes: { types: { user: { values: { by: 'lead', property: 'size' } } } },
};
const setups = [OWN, OWN.map((one) => Object.assign({}, one, OTHER[one.id]))].map((all) => setupWith(all, MENUS));
const some = (field: string, from: readonly string[]) =>
  random.below(3) === 0 ? {} : { [field]: random.one([...from, 'gone']) };

/** Mostly one of those that fit. */
const fitting = (field: string, from: readonly string[]) =>
  random.below(5) === 0 ? some(field, IDS) : { [field]: random.one(from) };

const PARENTS = { assignee: 'user', manager: 'user', 'tasks/epic': 'tasks/epic', [MENU]: MENU } as const;
const namedIn = (said: Readonly<Partial<Record<string, string>>>): Own['names'] =>
  Object.fromEntries(
    Object.entries(PARENTS).flatMap(([id, of]) => (said[id] === undefined ? [] : [[id, { of, all: [said[id]] }]])),
  );

const namesOf = (type: string) => ({
  ...fitting('assignee', USERS),
  ...(type !== 'tasks/epic' && fitting('tasks/epic', ['eggs', 'milk'])),
  ...(type !== MENU && fitting(MENU, ['feast'])),
});

/** Anybody can name anybody, also themselves, so there are loops and names of the wrong type. */
function anItem(id: string): Item {
  const name = `${random.below(3)} ${id}`; // so that another name also has another place in a list
  const isOdd = random.below(8) === 0;
  const isUser = isOdd !== USERS.includes(id);
  const type = isUser ? 'user' : ((isOdd ? undefined : MOSTLY[id]) ?? random.one(WORK));
  const category = random.one(['to-do', 'in-progress', 'done', 'canceled'] as const);
  const at = `2026-01-0${1 + random.below(9)}T10:00:00.000Z`;
  const comments = [{ resolved: random.below(2) === 0 }];
  const steps = [{ workflowProgress: random.one(['done', 'in progress', 'waiting']), ...some('by', USERS) }];
  const link = `https://example.org/${random.below(3)}`;
  const held = [random.one([...IDS, 'gone']), random.one(IDS)];
  const insides = Array.from({ length: type === 'assets/asset' ? 2 : 1 }, () => random.one(Object.keys(MOSTLY)));
  const refers = [
    { property: 'keeps', called: 'Keeps', of: ['user', 'assets/asset'], others: false, all: held },
    { property: 'inside', called: 'Inside', of: WORK, others: false, all: random.below(2) === 0 ? [] : insides },
    // This can also be the name of somebody who isn't there, and then somebody comes who has it as their ID
    { property: 'friend', called: 'Friend', of: ['user'], others: true, all: [random.one(IDS)] },
  ];
  const status = isUser ? {} : { status: { id: category, category }, at, detail: { comments, steps } };
  return {
    id,
    kind: isUser ? 'team' : 'work',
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
          ...(type === 'assets/asset' && { eaten: random.below(5) / 4 }),
          ...(type === 'tasks/task' && { served: random.below(5) / 4 }),
          ...linkFacts('read', type === 'tasks/epic' ? [link] : []),
        },
    row: {},
    own: {
      name,
      row: status,
      names: namedIn(isUser ? some('manager', USERS) : namesOf(type)),
      ...(type === 'assets/asset' && some('origin', IDS)),
      ...(!isUser && { refers }),
    },
  };
}

const all = (db: Database) => ({
  items: db.all('select id, worked from items order by id'),
  facts: db.all('select id, property, place, value from facts join items using (n) order by id, property, place'),
  naming: db.all('select id, property, named, counts from naming join items using (n) order by id, property, named'),
});

/** What is left of a deleted one, which keeps its type. */
const deleted = ({ facts: _facts, own: _own, ...item }: Item): Item => ({
  ...item,
  kind: 'deleted',
  facts: {},
  own: { name: item.name, row: {}, names: {}, isDeleted: true },
});

/** Puts one in, or takes one out. */
function change(keep: Keep, items: Map<string, Item>): void {
  const id = random.one(IDS);
  if (random.below(12) === 0) {
    items.delete(id);
    keep.only(id, new Set());
    return;
  }
  const item = random.below(12) === 0 ? deleted(anItem(id)) : anItem(id);
  items.set(id, item);
  keep.put(item);
}

/** Somebody can add, change or take out a definition at any time. */
const defined = (now: readonly Calculation[]) =>
  random.below(5) === 0 ? random.one(setups).calculations.filter(() => random.below(10) > 0) : now;

test('nothing is wrong with these definitions', () => {
  expect(setups.flatMap(({ notices }) => notices)).toEqual([]);
});

test.each(PARTS)('one change comes to the same as working out everything, part %d', (part) => {
  random = new Random(Number(GLOPPER_SEED) + 1000 * part);
  const db = new Database();
  const items = new Map<string, Item>();
  let used: readonly Calculation[] = [];
  for (let n = 0; n < Number(GLOPPER_ROUNDS) / PARTS.length; n += 1) {
    used = defined(used);
    const keep = new Keep(db, used);
    for (let more = random.below(2); more >= 0; more -= 1) change(keep, items);
    atOnce(keep.workOut());
    const fresh = new Database();
    const whole = new Keep(fresh, used);
    for (const item of items.values()) whole.put(item);
    atOnce(whole.workOut());
    expect(all(db)).toEqual(all(fresh));
    fresh.close();
  }
  db.close();
});
