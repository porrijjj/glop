/** A type that an extension brings for other work to nest under, as under an epic. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery } from '#backend/calls/sample.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { extensionIn } from '#backend/files/extension.ts';

const PARTY = { id: 'party', name: 'Party', many: 'Parties', icon: 'text', about: 'All that one party needs.' };
/** Both the type and the property that nests work under it. */
const ID = 'cakes/party';
const FOR = {
  id: 'party',
  name: 'Party',
  kind: 'record',
  of: [ID],
  nests: true,
  types: { work: 'saved', [ID]: 'itself' },
};
const WITH = { types: [...EXTENSION.types, PARTY], properties: [FOR] };
const ASKED = { properties: { 'requested-by': 'Ann' }, by: 'ann' };
const WEDDING = { ...ASKED, type: 'party', name: 'Wedding' };

let project: ReturnType<typeof bakery>;
beforeEach(() => {
  const here = [installed(WITH)];
  project = bakery(() => ({ ...broughtBy(here, []), extensions: here, types: INSTALLED().types }));
});
afterEach(() => {
  project.end();
});
const rowOf = async (name: string) => (await project.asking.show({ name })).row;

test('any work can nest under it, and it counts all of that at any depth', async () => {
  const { asking } = project;
  await asking.add({ ...ASKED, type: 'task', name: 'Order candles' });
  await asking.add({ type: 'asset', name: 'Three tiers', assetType: 'cake', folder: 'art/tiers', by: 'ann' });
  const { row } = await asking.add({ ...WEDDING, work: ['Order candles', 'Three tiers'] });
  await asking.add({ ...ASKED, type: 'epic', name: 'Food', properties: { ...ASKED.properties, party: 'Wedding' } });
  for (const name of ['Bread', 'Salad'])
    await asking.add({ ...ASKED, type: 'task', name, properties: { ...ASKED.properties, epic: 'Food' } });
  await asking.move({ name: 'Order candles', status: 'done', by: 'ann' });
  await asking.move({ name: 'Bread', status: 'done', by: 'ann' });
  expect(await rowOf('Wedding')).toMatchObject({
    type: ID,
    properties: { 'open-work': 2, progress: (1 + 0 + 0.5) / 3 },
  });
  const all = { tab: 'work/open', view: 'list', filters: { [ID]: [row.id] } };
  const nested = await asking.find({ ...all, group: 'none' });
  expect(nested.lines).toMatchObject([
    { depth: 0, row: { name: 'Wedding' } },
    { depth: 1, row: { name: 'Food' } },
    { depth: 1, row: { name: 'Three tiers' } },
  ]);
  const grouped = await asking.find({ ...all, group: ID });
  expect(grouped.groups).toMatchObject([{ count: 2, row: { name: 'Wedding' } }]);
  await asking.move({ name: 'Wedding', status: 'done', by: 'ann' });
  expect((await rowOf('Wedding')).status).toBe('done');
});

test('only what other work nests under can be added with some of it', async () => {
  const { asking } = project;
  await asking.add({ ...ASKED, type: 'task', name: 'Order candles' });
  await expect(asking.add({ ...ASKED, type: 'task', name: 'Light', work: ['Order candles'] })).rejects.toThrow(
    'cannot belong to a task',
  );
  await asking.add(WEDDING);
  await expect(asking.add({ ...WEDDING, name: 'Birthday', work: ['Wedding'] })).rejects.toThrow(
    'Wedding cannot belong to a party',
  );
});

test.each([
  [{ ...WITH, properties: [{ ...FOR, of: ['epic'] }] }, 'nests needs exactly one type from this extension in of'],
  [{ ...WITH, properties: [{ ...FOR, kind: 'user', of: undefined }] }, 'nests: only allowed when kind is record'],
  [{ ...WITH, properties: [{ ...FOR, types: { task: { count: { by: 'epic' } } } }] }, 'types can only be "saved"'],
  [{ ...WITH, properties: [FOR, { ...FOR, id: 'also', name: 'Also' }] }, 'Also: another property already nests'],
  [
    {
      types: [...EXTENSION.types, { ...PARTY, stages: ['bake'], approval: { by: ['person'], open_results: 'block' } }],
      properties: [FOR],
    },
    'nothing can nest under cakes/party',
  ],
])('an extension that gets it wrong says why: %j', (said, why) => {
  const { why: unread = '', problems } = extensionIn(
    EXTENSION.id,
    '/made-up/cakes',
    JSON.stringify({ ...EXTENSION, ...said }),
  );
  expect([unread, ...problems].join('\n')).toContain(why);
});
