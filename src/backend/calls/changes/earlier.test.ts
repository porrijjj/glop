import { afterAll, expect, test } from 'vitest';
import { bakery } from '#backend/calls/sample.ts';
import { put } from '#backend/files/sample.ts';

const { root, asking, end } = bakery();
afterAll(end);

const CAKE = { name: 'Lantern lantern-0', stage: 'bake' };
const wholeNow = async () => {
  const { workflow, handIns } = await asking.show(CAKE);
  const whole = workflow?.steps.find(({ id }) => id === 'bake');
  return { handIns, whole };
};
/** Gives the revision that its answer says. */
async function handIn(file: string, of: { readonly part?: string } = {}) {
  put(root, `art/lantern-0/${file}`, file);
  const { workflow, step } = await asking.handIn({ ...CAKE, ...of, files: [file], by: 'ann' });
  return workflow?.steps.find(({ id }) => id === step)?.revision ?? '';
}

test('what is over keeps the revision it had, whatever happened to its parts and its plan', async () => {
  await handIn('base.txt', { part: 'base' });
  put(root, 'art/lantern-0/base.txt', 'changed, but not handed in');
  const edited = await handIn('first/whole.txt');
  put(root, 'art/lantern-0/base.txt', 'base.txt');
  const revision = await handIn('whole.txt');
  const said = { verdict: 'needs changes', finding: 'Too flat', by: 'Theo', userType: 'person' } as const;
  await asking.review({ ...CAKE, ...said, revision });
  await handIn('new/base.txt', { part: 'base' });
  const { whole } = await wholeNow();
  expect(whole?.revision).not.toBe(revision);
  expect(whole?.review?.revision).toBe(revision);
  expect(whole).toMatchObject({ newer: ['base.bake'], replanned: false });

  await handIn('new/whole.txt');
  await asking.addPart({ name: CAKE.name, part: 'Wick', stages: ['bake'] });
  const { handIns, whole: next } = await wholeNow();
  expect(handIns).toMatchObject([
    { revision, files: [{ path: 'art/lantern-0/whole.txt', state: 'replaced' }] },
    { revision: edited },
  ]);
  expect(next?.earlier).toMatchObject([{ review: { revision } }]);
});

test('a step whose plan changed says so, and not that files did', async () => {
  const said = { verdict: 'needs changes', finding: 'Too flat', by: 'Theo', userType: 'person' } as const;
  await asking.review({ ...CAKE, ...said, revision: await handIn('last/whole.txt') });
  expect((await wholeNow()).whole).toMatchObject({ newer: [], replanned: false });
  await asking.removePart({ name: CAKE.name, part: 'base' });
  expect((await wholeNow()).whole).toMatchObject({ newer: [], replanned: true });
});
