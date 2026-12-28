import { afterEach, expect, test } from 'vitest';
import { EXTENSION, installed, INSTALLED, statusesWith } from '#backend/cache/sample-extension.ts';
import { ANN, fill, put } from '#backend/files/sample.ts';
import * as formats from '#backend/files/formats.ts';
import * as places from '#backend/files/places.ts';
import { bakery } from './sample.ts';

const MILK = 'Buy milk lantern-0';
const LANTERN = 'Lantern lantern-0';
let end = () => {};
afterEach(() => {
  end();
});

/** The ID of each event with these words, and what it says. */
async function found(asking: ReturnType<typeof bakery>['asking'], words: string) {
  const { lines } = await asking.find({ tab: 'work/activity', words, take: 200 });
  return lines.flatMap((line) => ('event' in line ? [[line.event.id, line.event.says] as const] : []));
}
const ids = (all: Awaited<ReturnType<typeof found>>) => all.map(([id]) => id);
const revisionIn = ({ asset }: Awaited<ReturnType<ReturnType<typeof bakery>['asking']['handIn']>>) =>
  asset?.steps.find(({ id }) => id === 'base.bake')?.revision;

test('Activity says and finds the names that things have now', async () => {
  let brings = {};
  const made = bakery(() => ({ ...INSTALLED(), extensions: [installed(brings)] }));
  ({ end } = made);
  const { root, asking, here } = made;
  await asking.move({ name: MILK, status: 'Doing' });
  await asking.assign({ name: MILK, user: 'Ann' });
  const base = { name: LANTERN, part: 'base' };
  const revision = revisionIn(await asking.handIn({ ...base, files: ['art/lantern-0/base.txt'], by: 'Ann' }));
  const judged = { ...base, revision };
  await asking.result({ ...judged, validation: 'taste', outcome: 'fail', finding: 'Too sweet' });
  const saying = (words: string) => found(asking, words);
  const before = await Promise.all(['Doing', 'assigned ann', 'bake:', 'taste failed'].map(saying));
  expect(before.map(([first]) => first?.[1])).toEqual([
    'Moved to Doing',
    'Assigned to Ann',
    'base, bake: Taste failed',
    'base, bake: Taste failed',
  ]);

  put(root, places.STATUSES, JSON.stringify({ format: formats.statuses.number, ...statusesWith('Baking now') }));
  fill(root, (all) => {
    all.edit(formats.user, places.newUser('Ann', ANN), (now) => ({ ...now, name: 'Beth' }));
  });
  const [bake, pack] = EXTENSION.stages;
  const [taste] = EXTENSION.validations;
  brings = { stages: [{ ...bake, name: 'Oven' }, pack], validations: [{ ...taste, name: 'Bite' }] };
  await here.look('bakery');
  expect(await saying('Doing')).toEqual([]);
  expect(await saying('Ann')).toEqual([]);
  const after = await Promise.all(['baking now', 'assigned beth', 'oven:', 'bite failed'].map(saying));
  expect(after.map(ids)).toEqual(before.map(ids));
  expect(after.map(([first]) => first?.[1])).toEqual([
    'Moved to Baking now',
    'Assigned to Beth',
    'base, Oven: Bite failed',
    'base, Oven: Bite failed',
  ]);
});
