import { afterAll, beforeAll, expect, test } from 'vitest';
import { bakery, put } from './sample.ts';

const { root, here, asking, end } = bakery();
const guide = (id: string, name: string) => ({ id, name, about: `When you ${id}.`, file: `guides/${id}.md` });
const [oven, rack] = [guide('oven', 'Use the oven'), guide('rack', 'Cool on a rack')];
const putGuides = (...guides: object[]) => {
  put(root, 'glopper/guides.json', JSON.stringify({ format: 1, guides }));
};
beforeAll(() => {
  putGuides(oven);
  put(root, 'glopper/guides/oven.md', 'Then [let it rest](rack.md#drafts), not [in the pan](pan.md).');
  put(root, 'glopper/guides/rack.md', '# Drafts\n\nKeep the draft away.');
});
afterAll(end);

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const MILK = 'Buy milk lantern-0';
const by = { by: 'ann' };
const linkTo = async (name: string) => `glopper://bakery/${(await asking.show({ name })).row.id}`;
const namesIn = ({ lines }: { lines: readonly object[] }) =>
  lines.map((line) => String(Reflect.get(Reflect.get(line, 'row') ?? {}, 'name'))).toSorted();
/** What a section of a record lists. */
const listed = async (tab: string) => namesIn(await asking.find({ tab }));
const found = async (type: string, words?: string) =>
  namesIn(await asking.find({ filters: { type: [type] }, ...(words !== undefined && { words }) }));

test('a record mentions what its texts link to, as long as they do, and both sides show it', async () => {
  const [lantern, eggs, milk] = [await linkTo(LANTERN), await linkTo(EGGS), await linkTo(MILK)];
  const gone = 'glopper://bakery/gone-zzzzzzzzzz';
  const description = `After [the eggs](${eggs}), see ${lantern}. Not \`${milk}\`, Buy milk or ${gone}.`;
  await asking.add({ type: 'task', name: 'Bake', description, properties: { 'requested-by': 'Ann' }, ...by });
  expect(await listed('Bake/mentions')).toEqual([EGGS, LANTERN]);
  expect(await listed(`${EGGS}/mentioned-by`)).toEqual(['Bake']);

  const { comment } = await asking.comment({ name: 'Bake', text: `Or ${milk}?`, ...by });
  expect(await listed('Bake/mentions')).toEqual([EGGS, MILK, LANTERN]);
  await asking.deleteComment({ name: 'Bake', comment: comment.id, ...by });
  expect(await listed(`${MILK}/mentioned-by`)).toEqual([]);
  await asking.set({ name: 'Bake', description: 'Alone.', ...by });
  expect(await listed('Bake/mentions')).toEqual([]);
});

test('a guide mentions the guides whose files it links to, and is found by any word in its text', async () => {
  expect(await listed('oven/mentions')).toEqual([]);
  putGuides(oven, rack);
  await here.look('bakery');
  expect(await listed('oven/mentions')).toEqual(['Cool on a rack']);
  expect(await listed('rack/mentioned-by')).toEqual(['Use the oven']);
  expect(await found('guide', 'draft away')).toEqual(['Cool on a rack']);
  put(root, 'glopper/guides/oven.md', 'Serve it warm.');
  await here.look('bakery');
  expect(await found('guide', 'serve warm')).toEqual(['Use the oven']);
  expect(await listed('rack/mentioned-by')).toEqual([]);
});

test('whoever names a type finds its records in any project, and otherwise only work', async () => {
  expect(await found('Guide')).toContain('Use the oven');
  expect(await found('user')).toContain('Theo');
  expect((await found('validation')).length * (await found('tool')).length).toBeGreaterThan(0);
  const both = await asking.find({ filters: { type: ['guide', 'task'] } });
  expect(namesIn(both)).toEqual(expect.arrayContaining(['Use the oven', EGGS]));
  expect(namesIn(await asking.find({ words: 'oven' }))).toEqual([]);
});
