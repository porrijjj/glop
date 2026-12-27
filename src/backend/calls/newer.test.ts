/** What a project says while one of its files was saved by a newer Glopper. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import * as formats from '#backend/files/formats.ts';
import { onDisk, textsIn } from '#backend/files/look.ts';
import * as places from '#backend/files/places.ts';
import { ANN, fill, put } from '#backend/files/sample.ts';
import { bakery } from './sample.ts';

const { root, asking, end } = bakery();
const all = [...onDisk(root).places.keys()];
const placeOf = (...parts: readonly string[]) => all.find((place) => parts.every((part) => place.includes(part))) ?? '';
const ASSET = placeOf('/assets/', 'asset.json');
const EGGS = placeOf('/buy-eggs', 'task.json');
const PRICE = { id: 'price', name: 'Price', types: { task: 'saved', asset: 'saved' }, kind: 'text' };
beforeAll(() => {
  put(root, places.PROPERTIES, JSON.stringify({ format: formats.properties.number, properties: [PRICE] }));
  put(root, places.tagGroupAt('speed'), JSON.stringify({ format: formats.tagGroup.number, ...SPEED }));
  fill(root, (change) => {
    change.edit(formats.asset, ASSET, (now) => ({ ...now, project_tags: ['fast'], properties: { price: '3' } }));
    change.edit(formats.task, EGGS, (now) => ({ ...now, properties: { price: '3' } }));
  });
});
afterAll(end);
const SPEED = {
  name: 'Speed',
  about: null,
  icon: null,
  several: false,
  tags: [{ id: 'fast', name: 'Fast' }],
  deleted: false,
};

/** Raises the format of a file while `work` goes on. */
async function newer(place: string, work: () => Promise<void>): Promise<void> {
  const before = textsIn(root).text(place);
  put(root, place, before.replace(/"format": ?\d+/u, '"format": 99'));
  try {
    await work();
  } finally {
    put(root, place, before);
  }
}
const said = async () =>
  JSON.stringify([
    await asking.project(),
    await asking.show({ name: 'Buy eggs lantern-0' }),
    await asking.show({ name: 'Lantern lantern-0' }),
  ]);

test.each([
  ['the start of a task', placeOf('/buy-eggs', '/activity/')],
  ['the start of an asset', placeOf('/assets/', '/activity/')],
  ['the statuses', places.STATUSES],
  ['the properties', places.PROPERTIES],
  ['a tag group', places.tagGroupAt('speed')],
  ['the project', places.PROJECT],
])('nobody is told that something is missing because %s cannot be read', async (_, place) => {
  await newer(place, async () => {
    const now = await said();
    expect(now).toContain('requires a newer version of Glopper');
    expect(now).not.toMatch(/delete the folder|Remove it|has no |does not use/u);
  });
});

test('nobody counts as somebody else because the file of a user cannot be read', async () => {
  const place = placeOf(`${places.TEAM}/`);
  await newer(place, async () => {
    const why = `${place}: requires a newer version`;
    await expect(asking.assign({ name: 'Buy eggs lantern-0', user: 'Ann', by: ANN })).rejects.toThrow(why);
    await expect(asking.comment({ name: 'Buy eggs lantern-0', text: 'Six?', by: 'Ann' })).rejects.toThrow(why);
    await expect(asking.add({ type: 'user', name: 'Ann', userType: 'agent' })).rejects.toThrow(why);
  });
});

test('whoever uses this computer is told which file keeps them from writing', async () => {
  const says = { name: 'Buy eggs lantern-0', text: 'Brown?', by: 'Theo' };
  const { you } = await asking.you({ name: 'Theo' });
  await asking.comment(says);
  const place = places.userAt(you.id);
  await newer(place, async () => {
    await expect(asking.comment(says)).rejects.toThrow(
      `Nothing was saved because of ${place}: requires a newer version`,
    );
  });
});

test('a record that cannot be read is not taken for another one', async () => {
  await newer(ASSET, async () => {
    await expect(asking.set({ name: 'Buy eggs lantern-0', mentions: ['Lantern lantern 0'] })).rejects.toThrow(
      'cannot be read',
    );
  });
});
