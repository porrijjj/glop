import { afterAll, beforeAll, expect, test } from 'vitest';
import { bakery, put } from './sample.ts';

const { root, here, asking, end } = bakery();
const guide = (id: string, name: string) => ({ id, name, about: `When you ${id}.`, file: `guides/${id}.md` });
beforeAll(() => {
  const guides = [guide('oven', 'Use the oven'), guide('rack', 'Cool on a rack')];
  put(root, 'glopper/guides.json', JSON.stringify({ format: 1, guides }));
  const tabs = [{ id: 'guides', name: 'Guides', data: 'guides' }];
  put(root, 'glopper/pages.json', JSON.stringify({ format: 1, pages: [{ id: 'overview', name: 'Overview', tabs }] }));
  put(root, 'glopper/guides/oven.md', 'Then [let it rest](rack.md#drafts), not [in the pan](pan.md).');
  put(root, 'glopper/guides/rack.md', '# Drafts\n\nKeep the draft away.');
});
afterAll(end);

const LANTERN = 'Lantern lantern-0';
const EGGS = 'Buy eggs lantern-0';
const MILK = 'Buy milk lantern-0';
const by = { by: 'ann' };
const linkTo = async (name: string) => `glopper://bakery/${(await asking.show({ name })).row.id}`;
/** What a section of a record, or a tab, lists. */
const listed = async (tab: string, words?: string) =>
  (await asking.find({ tab, ...(words !== undefined && { words }) })).lines
    .flatMap((line) => ('row' in line ? [line.row.name] : []))
    .toSorted();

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
  expect(await listed('oven/mentions')).toEqual(['Cool on a rack']);
  expect(await listed('rack/mentioned-by')).toEqual(['Use the oven']);
  expect(await listed('overview/guides', 'draft away')).toEqual(['Cool on a rack']);
  put(root, 'glopper/guides/oven.md', 'Serve it warm.');
  await here.look('bakery');
  expect(await listed('overview/guides', 'serve warm')).toEqual(['Use the oven']);
  expect(await listed('rack/mentioned-by')).toEqual([]);
});
