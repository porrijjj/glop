/** Starting to use the stages of other work, and stopping again. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ANN } from '#backend/files/sample.ts';
import { type Robots, robotsMade } from './sample-robots.ts';

/** What a fork doesn't take from the one it is from. */
const asked = { 'requested-by': 'ann' };

let robots: Robots;
beforeEach(async () => {
  robots = await robotsMade();
});
afterEach(() => {
  robots.end();
});

/** What each step of it uses, as people call that. */
async function used(name: string): Promise<Record<string, string[]>> {
  const { workflow } = await robots.asking.show({ name });
  const all = workflow?.steps.map(({ id, uses = [] }) => [id, uses.map((one) => one.name)] as const) ?? [];
  return Object.fromEntries(all);
}

test('a fork uses every stage before its own and begins with what is planned from there on', async () => {
  const { asking } = robots;
  const { name } = robots.at('robot');
  await asking.set({ name, properties: { tags: ['small'], branch: 'big-robot' } });
  await robots.make('robot smooth', 'Round');
  await asking.addPart({ name, part: 'Arm', stages: ['sketch', 'smooth'] });
  const { row, taken } = await asking.fork({ name, stage: 'shape', folder: 'art/other', properties: asked, by: 'ann' });
  expect(taken).toEqual({ from: 'robot', properties: ['assets/tags'], stages: ['smooth'], parts: ['Arm'] });
  expect(await used(row.id)).toEqual({ sketch: ['sketch of robot'], shape: [], smooth: [], 'arm.smooth': [] });
});

test('a fork goes to whoever is named for it, or else to whoever makes it, as added work does', async () => {
  const { asking } = robots;
  const { name } = robots.at('robot');
  const assignee = async (folder: string, properties: object) => {
    const { workflow } = await asking.fork({
      name,
      stage: 'shape',
      folder,
      properties: { ...asked, ...properties },
      by: 'ann',
    });
    return workflow?.steps.find(({ id }) => id === 'shape')?.assignee;
  };
  expect(await assignee('art/own', {})).toMatchObject({ user: ANN });
  expect(await assignee('art/named', { assignee: 'Cy' })).toMatchObject({ name: 'Cy' });
});

test('whatever is used names the work that made it, also through another one that only uses it', async () => {
  const { asking } = robots;
  const { name } = robots.at('bare');
  const { row } = await asking.fork({ name, stage: 'smooth', folder: 'art/one', properties: asked, by: 'ann' });
  expect(await used(row.id)).toEqual({ sketch: ['sketch of robot'], shape: ['shape of robot'], smooth: [] });
  expect(row.stages?.map(({ workflowProgress }) => workflowProgress)).toEqual(['done', 'done', 'to do']);
  await expect(asking.fork({ name, stage: 'sketch', folder: 'art/two' })).rejects.toThrow('sketch is the first stage');
});

test('a step starts and stops using others, whole or a part, and needs its own files for another stage', async () => {
  const { asking } = robots;
  await asking.addPart({ name: robots.at('walk').name, part: 'Arm', stages: ['smooth'] });
  await robots.add('dance', 'dance');
  const name = robots.at('dance').name;
  await asking.plan({ name, stage: 'steps', uses: ['walk/smooth', 'walk/Arm, smooth'] });
  expect(await used(name)).toEqual({ steps: ['smooth of walk', 'Arm, smooth of walk'] });
  expect(await robots.steps('dance')).toBe('steps: waiting');
  await expect(asking.plan({ name, stage: 'steps', uses: ['walk'] })).rejects.toThrow('Specify which stage of walk');

  await asking.addPart({ name: robots.at('bare').name, part: 'Hand', stages: ['sketch'] });
  const hand = { name: robots.at('bare').name, stage: 'sketch', part: 'Hand' };
  expect((await asking.plan({ ...hand, uses: ['robot'] })).workflow?.steps).toContainEqual(
    expect.objectContaining({ id: 'hand.sketch', workflowProgress: 'done', onlyUses: true }),
  );
  await asking.plan({ ...hand, uses: [] });
  expect((await used(hand.name))['hand.sketch']).toEqual([]);
});

test('nobody takes a step away that other work uses, and one that a merge took away can be let go', async () => {
  const { asking } = robots;
  const [{ name }, walk] = [robots.at('bare'), robots.at('walk').name];
  await asking.addPart({ name, part: 'Hand', stages: ['sketch', 'smooth'] });
  await robots.add('dance', 'dance');
  const steps = { name: robots.at('dance').name, stage: 'steps' };
  await asking.plan({ ...steps, uses: ['bare/Hand, smooth'] });
  const stops = `dance uses Hand, smooth. Stop using it in dance first: glopper plan ${steps.name} steps --uses none`;
  await expect(asking.removePart({ name, part: 'Hand' })).rejects.toThrow(stops);
  await expect(asking.setPart({ name, part: 'Hand', stages: ['sketch'] })).rejects.toThrow(stops);
  await asking.plan({ ...steps, uses: [] });
  await asking.removePart({ name, part: 'Hand' });
  await expect(asking.unplan({ name, stage: 'smooth' })).rejects.toThrow(
    'walk uses smooth. Stop using it in walk first: ',
  );

  await robots.merge('walk smooth', 'bare rest');
  await robots.stand();
  expect((await asking.show({ name: walk })).problems).toEqual([expect.stringContaining('has no such step')]);
  await asking.plan({ name: walk, stage: 'smooth', uses: [] });
  expect((await asking.show({ name: walk })).problems).toEqual([]);
  await asking.unplan({ name, stage: 'smooth' });
});

test('a fork that somebody sends twice is there once, also when its name fits what it is from', async () => {
  const { asking } = robots;
  const again = { name: 'rob', stage: 'shape', folder: 'art/rob-two', properties: asked, id: 'b2c3d4f5g6', by: 'ann' };
  const { row } = await asking.fork(again);
  expect((await asking.fork(again)).row).toMatchObject({ id: row.id, name: 'rob-two' });
});

test('a name with a slash is that work, before it is a step of other work', async () => {
  const { asking } = robots;
  await robots.add('dance', 'dance');
  const at = { name: robots.at('dance').name, stage: 'steps' };
  await asking.set({ name: robots.at('walk').name, rename: 'bare/smooth' });
  await asking.plan({ ...at, uses: ['bare/smooth/smooth'] });
  expect(await used(at.name)).toEqual({ steps: ['smooth of bare/smooth'] });
  await expect(asking.plan({ ...at, uses: ['bare/smooth'] })).rejects.toThrow('which stage of bare/smooth');
});
