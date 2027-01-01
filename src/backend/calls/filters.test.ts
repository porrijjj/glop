import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { ANN, put } from '#backend/files/sample.ts';
import { become } from '#backend/files/you.ts';
import { keepsFor } from '#backend/storage/keeps-for.ts';
import { bakery } from './sample.ts';

const EGGS = 'Buy eggs lantern-0';
const LANTERN = 'Lantern lantern-0';
let end = () => {};
afterEach(() => {
  end();
});

/** A bakery that could make pies too, and hasn't yet. */
function withPies() {
  const [cake] = EXTENSION.types;
  const extensions = [installed({ types: [cake, { ...cake, id: 'pie', name: 'Pie' }] })];
  const made = bakery(() => ({ ...broughtBy(extensions, []), extensions, types: INSTALLED().types }));
  ({ end } = made);
  return made;
}

test('a filter that somebody picked stays when nothing matches it any more, and finds nothing', async () => {
  const { asking } = withPies();
  const asked = { text: 'Sweet?', options: ['Yes', 'No'], for: ['Ann'], by: 'Ann' };
  const { comment } = await asking.comment({ name: EGGS, ...asked });
  await asking.set({ name: EGGS, properties: { branch: 'oven' } });
  const cake = { 'asset-type': ['cakes/cake'] };
  const picked: [string, string, string, () => Promise<unknown>, object?][] = [
    [
      'activity',
      'question',
      'awaiting',
      () => asking.answer({ name: EGGS, comment: comment.id, option: 'Yes', by: 'Ann' }),
    ],
    ['open', 'branch', 'oven', () => asking.set({ name: EGGS, properties: { branch: 'yard' } })],
    ['open', 'tags', 'cakes/small', () => asking.set({ name: LANTERN, properties: { tags: null } }), cake],
  ];
  for (const [at, property, choice, change, beside] of picked) {
    const tab = `work/${at}`;
    const filters = { ...beside, [property]: [choice] };
    const offered = async (on: object) =>
      Object.values((await asking.choices({ tab, filters: on, properties: [property] })).choices).flat();
    expect((await asking.find({ tab, filters })).count).toBe(1);
    await change();
    const { count, uses } = await asking.find({ tab, filters });
    expect([count, uses.filters]).toEqual([0, filters]);
    expect(await offered(filters)).toContain(choice);
    expect(await offered({ ...beside })).not.toContain(choice);
  }
});

test('a filter goes when its choice is gone, or can never fit the asset type beside it', async () => {
  const { root, here, asking } = withPies();
  const paint = async (...ids: readonly string[]) => {
    const choices = ids.map((id) => ({ id, name: id }));
    const kind = { kind: 'choice', types: { asset: 'saved' }, several: ['asset'] };
    const properties = [{ id: 'paint', name: 'Paint', ...kind, choices }];
    put(root, 'glopper/properties.json', JSON.stringify({ format: 2, properties }));
    await here.look('bakery');
  };
  const left = async (filters: object) => (await asking.find({ tab: 'work/open', filters })).uses.filters;
  await paint('red', 'blue');
  await asking.set({ name: LANTERN, properties: { paint: ['red', 'blue'] } });
  expect(await left({ paint: ['red'] })).toEqual({ paint: ['red'] });
  await paint('blue');
  expect(await left({ paint: ['red'] })).toEqual({});
  const pie = { 'asset-type': ['cakes/pie'] };
  expect(await left({ ...pie, paint: ['blue'], tags: ['cakes/small'] })).toEqual({ ...pie, paint: ['blue'] });
});

test('me is whoever asks, in a tab and in every filter for a user', async () => {
  const { root, here, asking } = withPies();
  const tab = { id: 'own', name: 'Own', data: 'work', filter: { assignee: 'me' } };
  const activity = { id: 'log', name: 'Log', data: 'activity' };
  const pages = [{ id: 'mine', name: 'Mine', tabs: [tab, activity] }];
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages }));
  await here.look('bakery');
  const bo = (await asking.add({ type: 'user', name: 'Bo', userType: 'person', by: 'Ann' })).row.id;
  const base = { name: LANTERN, stage: 'bake', by: 'Ann' };
  const { row: eggs } = await asking.assign({ name: EGGS, user: 'Ann', by: 'Ann' });
  await asking.assign({ ...base, part: 'base', user: 'Bo' });
  const { row: lantern } = await asking.assign({ ...base, part: 'top', user: 'Ann' });
  const own = (asked: object = {}) =>
    Promise.all(
      [eggs, lantern].map(async ({ id }) => (await asking.find({ tab: 'mine/own', records: [id], ...asked })).count),
    );
  const be = (id: string, name: string) => become(keepsFor(root), () => ({ id, name, color: 'teal' }));
  await be(ANN, 'Ann');
  expect([await own(), await own({ me: 'Bo' })]).toEqual([
    [1, 1],
    [0, 1],
  ]);
  await be(bo, 'Bo');
  expect(await own()).toEqual([0, 1]);

  const log = async (...assignee: string[]) => (await asking.find({ tab: 'mine/log', filters: { assignee } })).count;
  const before = await log('me');
  expect([await log(bo), await log('me', bo)]).toEqual([before, before]);
  await asking.add({
    type: 'task',
    name: 'Buy flour',
    properties: { 'requested-by': 'Ann', assignee: 'Bo' },
    by: 'Ann',
  });
  expect(await log('me')).toBeGreaterThan(before);
  const { choices } = await asking.choices({ tab: 'mine/log', properties: ['assignee', 'for', 'kind'] });
  expect(Object.values(choices).map(([first]) => String(first))).toEqual(['me', 'me', 'moved']);
});

test('a tab can start with filters that leave records out, until somebody filters it', async () => {
  const { root, here, asking } = withPies();
  const open = { type: ['task'], not: { 'status-category': 'done', assignee: ['', 'me'] } };
  const twice = { 'status-category': 'to-do', not: { status: 'done' } };
  const tabs = Object.entries({ open, twice }).map(([id, picked]) => ({ id, name: id, data: 'work', picked }));
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [{ id: 'mine', name: 'Mine', tabs }] }));
  await here.look('bakery');
  await become(keepsFor(root), () => ({ id: ANN, name: 'Ann', color: 'teal' }));
  const bo = (await asking.add({ type: 'user', name: 'Bo', userType: 'person' })).row.id;
  const task = async (name: string, assignee: string | null, status: string) =>
    (await asking.add({ type: 'task', name, status, properties: { 'requested-by': 'Ann', assignee } })).row.id;
  const left = await task('Knead', bo, 'To do');
  const others = [await task('Fold', bo, 'Done'), await task('Rest', ANN, 'To do')];
  const nobodys = await task('Shape', bo, 'To do');
  await asking.assign({ name: nobodys, user: null });
  const records = [left, nobodys, ...others];
  const { count, uses } = await asking.find({ tab: 'mine/open', records });
  expect([count, uses.filters, uses.not]).toEqual([1, { type: ['task'] }, { status: ['done'], assignee: ['', 'me'] }]);
  const asked = { tab: 'mine/open', filters: {}, not: { assignee: [bo] } };
  expect((await asking.find({ ...asked, records })).count).toBe(3); // what is done has no assignee
  expect((await asking.find({ ...asked, records: [left] })).count).toBe(0);
  const { notices } = await asking.project();
  expect(notices.join('\n')).toContain('Tab twice uses Status both inside and outside not in picked');
});
