/** Forks: work that goes on from a step of other work, which answers for everything below it. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { Project } from '#backend/cache/project.ts';
import { ANN, remove } from '#backend/files/sample.ts';
import { FINDS, type Robots, robotsMade, STATUS } from './sample-robots.ts';
import { stepCalled } from './step-called.ts';

let robots: Robots;
beforeEach(async () => {
  robots = await robotsMade();
});
afterEach(() => {
  robots.end();
});

test('a fork waits for the step below, and is open again only once that is Done with other files', async () => {
  expect(await robots.stand()).toBe('done, done, done');
  await robots.open('robot sketch');
  expect(await robots.stand()).toBe('in progress, in progress, in progress');
  await robots.make('robot sketch', 'Bigger hands');
  expect(await robots.stand()).toBe('in review, in progress, in progress');
  await robots.approve('robot shape'); // with the same file, so nothing is different for whoever forked it
  expect(await robots.stand()).toBe('done, done, done');
  await robots.make('robot shape', 'Bigger hands');
  expect(await robots.stand()).toBe('done, in review, in progress');
  await robots.approve('bare smooth');
  expect(await robots.stand()).toBe('done, done, done');
});

test('a fork says what it is forked from, what it waits for and what changed there', async () => {
  const bare = robots.at('bare smooth');
  const { name: id } = robots.at('robot shape');
  const step = `${id}/shape`;
  await robots.open('robot shape');
  await robots.stand();
  const { workflow } = await robots.asking.show(bare);
  expect(workflow).toMatchObject({
    forkedFrom: { step, record: id, at: 'shape', name: 'shape of robot' },
    stages: [{ id: 'smooth' }],
    steps: [{ id: 'smooth', workflowProgress: 'waiting', waiting: [step] }],
  });
  await expect(robots.open('bare smooth')).rejects.toThrow('smooth is waiting for shape of robot');
  await robots.make('robot shape', 'Bigger hands');
  await robots.stand();
  expect((await robots.asking.show(bare)).workflow?.steps).toMatchObject([
    { workflowProgress: 'changed', since: { files: false, steps: [step], others: [] } },
  ]);
});

test('a fork of a fork at the same stage goes on from the same step, and finds the work that has it', async () => {
  await robots.forkFrom('thin', 'bare shape');
  await robots.make('thin smooth', 'Long legs');
  await robots.cancel('bare'); // which ends nothing for it
  await robots.open('robot shape');
  expect(await robots.stand()).toBe('in progress, canceled, in progress, in progress');
  const thin = await robots.asking.show(robots.at('thin smooth'));
  expect(thin.problems).toEqual([]);
  expect(thin.workflow?.forkedFrom).toMatchObject({ record: robots.at('robot').name, name: 'shape of robot' });
  await robots.make('robot shape', 'Round');
  expect(await robots.stand()).toBe('done, canceled, done, done');
});

test('a fork begins with what its origin has, except for what is about that alone, and says so', async () => {
  const { asking } = robots;
  const { name } = robots.at('robot');
  await asking.set({ name, properties: { tags: ['small'], branch: 'big-robot' } });
  await robots.make('robot smooth', 'Round');
  await asking.addPart({ name, part: 'Arm', stages: ['sketch', 'smooth'] });
  const { row, taken } = await asking.fork({ name, stage: 'shape', folder: 'art/other', by: 'ann' });
  expect(taken).toEqual({ from: 'robot', properties: ['tags'], stages: ['smooth'], parts: ['Arm'] });
  const { workflow } = await asking.show({ name: row.id });
  expect(workflow).toMatchObject({ steps: [{ id: 'shape' }, { id: 'smooth' }, { id: 'arm.smooth' }] });
});

test('a fork goes to whoever is named for it, or else to whoever makes it, as added work does', async () => {
  const { asking } = robots;
  const { name } = robots.at('robot');
  await asking.addPart({ name, part: 'Arm', stages: ['shape'] });
  await asking.assign({ name, stage: 'shape', part: 'Arm', user: 'Bo' });
  const assignee = async (id: string) => (await asking.show({ name: id })).workflow?.steps.at(-1)?.assignee;
  const fork = async (folder: string, properties: object) =>
    assignee((await asking.fork({ name, stage: 'shape', folder, properties, by: 'ann' })).row.id);
  const all = [await assignee(name), await fork('art/own', {}), await fork('art/named', { assignee: 'Cy' })];
  expect(all).toMatchObject([{ name: 'Bo' }, { user: ANN }, { name: 'Cy' }]);
});

test('a fork goes on from the stage before unless somebody names one, and only from one that its origin has', async () => {
  const forks = (from: string, stage: string) => robots.forkFrom('one', from, { stage, on: undefined });
  await expect(forks('robot', 'sketch')).rejects.toThrow('robot has no stage before that one');
  await expect(robots.forkFrom('one', 'robot smooth')).rejects.toThrow('robot has no step planned for smooth');
  await expect(forks('bare', 'shape')).rejects.toThrow('sketch of bare comes from robot. Fork robot');
  await forks('bare', 'smooth');
  const { workflow } = await robots.asking.show(robots.at('one smooth'));
  expect(workflow?.forkedFrom).toMatchObject({ name: 'shape of robot', stages: [{}, {}] });
});

test('nobody who changes the work below waits for its forks, and nobody decides by what those said before', async () => {
  const { name, stage } = robots.at('bare smooth');
  await robots.open('robot shape');
  const project = new Project('bakery', robots.root, FINDS);
  const shown = project.ask(({ db }) => db.all(`${STATUS} and id in (select id from forks where due = 1)`, name));
  const decided = project.ask((now) => stepCalled(now, { name, stage }, 'move').stands?.get(stage)?.workflowProgress);
  project.close();
  expect({ shown, decided }).toEqual({ shown: [['done']], decided: 'waiting' });
});

test.each<[string, () => Promise<unknown>, string, string[]]>([
  ['canceled once its step is Done', () => robots.cancel('robot'), 'canceled, done, done', []],
  [
    'canceled before that',
    async () => {
      await robots.open('robot shape');
      await robots.cancel('robot');
    },
    'canceled, in progress, in progress',
    ['robot was canceled before shape was Done, so this fork cannot continue. Resume robot or cancel this fork'],
  ],
  [
    'left without a file',
    () => {
      remove(`${robots.root}/art/robot/shape.txt`);
      return Promise.resolve();
    },
    'done, done, done',
    ['shape of robot: a file is missing'],
  ],
  [
    'gone',
    async () => {
      remove(`${robots.root}/${await robots.placeOf('robot')}`);
    },
    'invalid, in progress',
    ['bare is forked from robot, which is missing. Restore robot from Git'],
  ],
  [
    'forked from its own fork',
    () => robots.loop('robot', 'walk smooth'),
    'invalid, invalid, invalid',
    ['bare is forked from itself through robot. Change what one of them is forked from'],
  ],
])('a fork says so when the work below is %s', async (_, change, now, problems) => {
  await change();
  expect(await robots.stand()).toBe(now);
  expect((await robots.asking.show({ name: robots.at('bare').name })).problems).toEqual(problems);
});

test.each(['robot shape', 'bare smooth'])(
  'nobody sets a fork to Done while nobody can read that %s is open again',
  async (called) => {
    await robots.send('bare smooth', 'Smaller');
    const letGo = await robots.openHeld(called);
    try {
      await expect(robots.approve('bare smooth')).rejects.toThrow('could not be opened');
      await robots.stand();
      const { problems } = await robots.asking.show({ name: robots.at('walk').name });
      expect(problems?.join()).toContain('could not be opened'); // from two forks further down too
    } finally {
      letGo();
    }
    expect((await robots.stand()).split(', ')[1]).toBe('in progress');
  },
);
