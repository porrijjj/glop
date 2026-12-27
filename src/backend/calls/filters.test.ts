import { afterEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { ANN, put } from '#backend/files/sample.ts';
import { bakery } from './sample.ts';

const EGGS = 'Buy eggs lantern-0';
const LANTERN = 'Lantern lantern-0';
let end = () => {};
afterEach(() => {
  end();
});

/** A bakery that could make pies too, and hasn't yet. */
function withPies() {
  const [cake] = EXTENSION.asset_types;
  const extensions = [installed({ asset_types: [cake, { ...cake, id: 'pie', name: 'Pie' }] })];
  const made = bakery(() => ({ ...broughtBy(extensions, []), extensions, types: INSTALLED().types }));
  ({ end } = made);
  return made;
}

test('a filter that somebody picked stays when nothing matches it any more, and finds nothing', async () => {
  const { asking } = withPies();
  const asked = { text: 'Sweet?', options: ['Yes', 'No'], for: ['Ann'], by: 'Ann' };
  const { comment } = await asking.comment({ name: EGGS, ...asked });
  await asking.set({ name: EGGS, branch: 'oven' });
  const cake = { 'asset-type': ['cakes/cake'] };
  const picked: [string, string, string, () => Promise<unknown>, object?][] = [
    ['activity', 'awaiting', ANN, () => asking.answer({ name: EGGS, comment: comment.id, option: 'Yes', by: 'Ann' })],
    ['open', 'branch', 'oven', () => asking.set({ name: EGGS, branch: 'yard' })],
    ['open', 'tags', 'small', () => asking.set({ name: LANTERN, properties: { tags: null } }), cake],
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
  const paint = async (...tags: readonly string[]) => {
    const all = tags.map((id) => ({ id, name: id, about: 'Like a cherry.' }));
    const saved = { format: 1, name: 'Paint', about: null, icon: null, several: true, tags: all, deleted: false };
    put(root, 'glopper/tags/paint.json', JSON.stringify(saved));
    await here.look('bakery');
  };
  const left = async (filters: object) => (await asking.find({ tab: 'work/open', filters })).uses.filters;
  await paint('red', 'blue');
  await asking.set({ name: LANTERN, properties: { paint: ['red', 'blue'] } });
  expect(await left({ paint: ['red'] })).toEqual({ paint: ['red'] });
  await paint('blue');
  expect(await left({ paint: ['red'] })).toEqual({});
  const pie = { 'asset-type': ['cakes/pie'] };
  expect(await left({ ...pie, paint: ['blue'], tags: ['small'] })).toEqual({ ...pie, paint: ['blue'] });
});
