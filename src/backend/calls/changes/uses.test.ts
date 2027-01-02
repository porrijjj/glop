/** Work that uses the files of other work, which answers for them. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { Project } from '#backend/cache/project.ts';
import { Asking } from '#backend/calls/ask-all.ts';
import { Here } from '#backend/calls/here.ts';
import { Working } from '#backend/calls/sample-steps.ts';
import { put, putDated, remove } from '#backend/files/sample.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { FINDS, findsWith, type Robots, robotsMade, STATUS } from './sample-robots.ts';
import { stepCalled } from './step-called.ts';

let robots: Robots;
beforeEach(async () => {
  robots = await robotsMade();
});
afterEach(() => {
  robots.end();
});

test('another try from the same sketch is Done there, waits while that is open, and is Changed once it is another one', async () => {
  await robots.add('twin');
  await robots.use('twin', { sketch: ['robot sketch'] });
  expect(await robots.steps('twin')).toBe('shape: to do, sketch: done');
  await robots.make('twin shape', 'Square');
  await robots.open('robot sketch');
  expect(await robots.steps('twin')).toBe('shape: waiting, sketch: waiting');
  await expect(robots.open('twin shape')).rejects.toThrow('shape is waiting for sketch of robot');
  await robots.make('robot sketch', 'Round');
  expect(await robots.steps('twin')).toBe('shape: done, sketch: done');
  await robots.make('robot sketch', 'Bigger hands');
  expect(await robots.steps('twin')).toBe('shape: changed, sketch: done');
  await expect(robots.open('twin sketch')).rejects.toThrow(
    'This stage only uses sketch of robot. Attach files of its own first',
  );
});

test('one that goes on from a shape is Changed when that is, and so is one that uses it', async () => {
  const { name: id } = robots.at('robot');
  await robots.make('robot shape', 'Bigger hands');
  expect(await robots.stand()).toBe('done, in review, in progress');
  const { workflow } = await robots.asking.show(robots.at('bare smooth'));
  expect(workflow?.steps).toMatchObject([
    {
      workflowProgress: 'done',
      uses: [{ step: `${id}/shape`, record: id, at: 'shape', name: 'shape of robot' }],
      validations: [],
    },
    { workflowProgress: 'changed', since: { files: false, steps: [`${id}/shape`], others: [] } },
  ]);
  await robots.approve('bare smooth');
  expect(await robots.steps('walk')).toBe('shape: done, sketch: done, smooth: changed');
  await robots.approve('walk smooth');
  expect(await robots.stand()).toBe('done, done, done');
});

test('a sketch with more than what it uses needs a review of its own, while a shape that is only used stays Done', async () => {
  await robots.begin('bare sketch');
  expect(await robots.steps('bare')).toBe('shape: done, sketch: to do, smooth: waiting');
  await robots.send('bare sketch', 'With a hat');
  expect(await robots.steps('bare')).toBe('shape: done, sketch: in review, smooth: waiting');
  await robots.approve('bare sketch');
  expect(await robots.steps('bare')).toBe('shape: done, sketch: done, smooth: changed');
  await robots.approve('bare smooth');
  await robots.make('robot sketch', 'Bigger hands');
  expect(await robots.steps('bare')).toBe('shape: waiting, sketch: changed, smooth: waiting');
});

test('a dance that uses a robot and a sword needs files of its own, and is Changed when either is', async () => {
  await robots.add('sword');
  await robots.make('sword sketch', 'Long');
  await robots.add('dance', 'dance');
  await robots.use('dance', { steps: ['robot shape', 'sword shape'] });
  expect(await robots.steps('dance')).toBe('steps: waiting');
  await robots.make('sword shape', 'Long');
  expect(await robots.steps('dance')).toBe('steps: to do');
  await robots.make('dance steps', 'Left, right');
  await robots.make('sword shape', 'Short');
  expect(await robots.steps('dance')).toBe('steps: changed');
  await robots.approve('dance steps');
  await robots.make('robot shape', 'Bigger hands');
  expect(await robots.steps('dance')).toBe('steps: changed');
});

test('a stage that also uses another one is made from that, so it needs files of its own', async () => {
  await robots.add('twin');
  await robots.use('twin', { shape: ['robot shape', 'robot sketch'] });
  await robots.make('twin sketch', 'Round');
  expect(await robots.steps('twin')).toBe('shape: to do, sketch: done');
  await robots.make('twin shape', 'Square');
  await robots.make('robot sketch', 'Bigger hands');
  await robots.approve('robot shape');
  expect(await robots.steps('twin')).toBe('shape: changed, sketch: done');
});

test('a part that is Done stays so when the whole uses another shape, as when it has one of its own', async () => {
  await robots.add('twin');
  await robots.asking.plan(robots.at('twin smooth'));
  await robots.asking.addPart({ name: robots.at('twin').name, part: 'head', stages: ['shape', 'smooth'] });
  await robots.use('twin', { sketch: ['robot sketch'], shape: ['robot shape'] });
  for (const step of ['head.shape', 'shape', 'head.smooth']) await robots.make(`twin ${step}`, 'Round');
  const now = 'head.shape: done, head.smooth: done, shape: waiting, sketch: done, smooth: waiting';
  await robots.open('robot shape');
  expect(await robots.steps('twin')).toBe(now);
  await robots.make('robot shape', 'Bigger hands');
  expect(await robots.steps('twin')).toBe(now.replace('waiting', 'changed'));
});

test('a stage that its type got since keeps an asset finished that a used shape was the last to finish', async () => {
  await robots.add('twin');
  await robots.make('twin sketch', 'Round');
  await robots.open('robot shape');
  await robots.use('twin', { shape: ['robot shape'] });
  await robots.make('robot shape', 'Bigger hands');
  const here = new Here([{ id: 'bakery', folder: robots.root }], findsWith('ship'), robots.root);
  try {
    const later = new Working(new Asking(here, 'bakery'));
    const [twin, shape] = [robots.at('twin').name, robots.at('robot shape')];
    const steps = ['shape: done', 'ship: to do', 'sketch: done'];
    expect(await later.progress(twin)).toEqual(['done', ...steps]);
    put(robots.root, 'art/robot/shape.txt', 'Smaller hands');
    await later.finish(shape, ['art/robot/shape.txt']);
    await here.look('bakery');
    expect(await later.progress(twin)).toEqual(['in progress', ...steps]);
  } finally {
    here.close();
  }
});

test('other files in a stage that nobody reviews change what uses it at once, as they do in the same asset', async () => {
  for (const name of ['dance', 'song']) await robots.add(name, 'dance');
  await robots.finish('dance rest', 'Slow');
  await robots.make('dance steps', 'Left, right');
  await robots.use('song', { steps: ['dance rest'] });
  await robots.make('song steps', 'Left, right');
  await robots.begin('dance rest');
  expect(await robots.steps('dance')).toBe('rest: done, steps: changed');
  expect(await robots.steps('song')).toBe('steps: changed');
});

test('and so does another shape that such a stage uses', async () => {
  for (const name of ['dance', 'song']) await robots.add(name, 'dance');
  await robots.use('dance', { rest: ['robot shape'] });
  await robots.finish('dance rest', 'Slow');
  await robots.use('song', { steps: ['dance rest'] });
  await robots.make('song steps', 'Left, right');
  await robots.make('robot shape', 'Bigger hands');
  expect(await robots.steps('song')).toBe('steps: changed');
});

test.each([
  ['its own', 'bare smooth', 'bare/smooth', 'Smaller', 'bare', 'sketch: done, shape: done, smooth: in review'],
  ['one that it is built on', 'robot shape', 'robot/sketch', 'Round', 'robot', 'sketch: changed, shape: waiting'],
  [
    'one of other work that it uses',
    'bare smooth',
    'robot/shape',
    'Round',
    'bare',
    'sketch: done, shape: waiting, smooth: waiting',
  ],
])('a review is refused when %s is another file with the same size and date', async (_, step, name, text, of, then) => {
  const file = `art/${name}.txt`;
  await robots.send(step, 'Smaller');
  putDated(robots.root, file, text);
  await robots.stand();
  putDated(robots.root, file, text.toUpperCase());
  await expect(robots.approve(step)).rejects.toThrow(
    `Nothing was saved because file contents changed: ${file}. Look at the current files first`,
  );
  const now = await robots.asking.show({ name: robots.at(of).name });
  expect(now.workflow?.steps.map(({ id, workflowProgress }) => `${id}: ${String(workflowProgress)}`).join(', ')).toBe(
    then,
  );
});

test('nobody who changes something waits for what uses it, and nobody decides by what that said before', async () => {
  const { name, stage } = robots.at('bare smooth');
  await robots.open('robot shape');
  const project = new Project('bakery', robots.root, FINDS);
  const shown = project.ask(({ db }) => db.all(`${STATUS} and id in (select id from uses where due = 1)`, name));
  const decided = project.ask((now) => stepCalled(now, { name, stage }, 'move').stands?.get(stage)?.workflowProgress);
  project.close();
  expect({ shown, decided }).toEqual({ shown: [['done']], decided: 'waiting' });
});

test.each<[string, () => Promise<unknown>, string, string[]]>([
  ['canceled once those are Done', () => robots.cancel('robot'), 'canceled, done, done', []],
  [
    'canceled before that',
    async () => {
      await robots.open('robot shape');
      await robots.cancel('robot');
    },
    'canceled, in progress, in progress',
    ['Uses shape of robot, but robot was canceled before that step was Done. Resume robot or stop using it'],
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
    'invalid, invalid',
    [
      expect.stringContaining('bare uses sketch of robot, but robot is missing. Restore robot from Git, or'),
      expect.stringContaining('bare uses shape of robot, but robot is missing. Restore robot from Git, or'),
    ],
  ],
  [
    'using it too',
    () => robots.merge('robot sketch', 'walk smooth'),
    'invalid, invalid, invalid',
    ['bare uses itself through robot. Change what one of them uses'],
  ],
])('an asset says so when the one with the steps that it uses is %s', async (_, change, now, problems) => {
  await change();
  expect(await robots.stand()).toBe(now);
  expect((await robots.asking.show({ name: robots.at('bare').name })).problems).toEqual(problems);
});

/** What is in the place of that sketch before Git LFS downloads it. */
const POINTER = {
  'art/robot/sketch.txt': `version https://git-lfs.github.com/spec/v1\noid sha256:${hashOf('Round')}\nsize 5\n`,
};

/** The files of work whose folder is gone, which one in the folder of the project is never taken for. */
const NO_FOLDER = ['sketch.txt from robot', 'shape.txt from robot'];

test.each([
  ['its own', 'robot shape', ['art/robot/sketch.txt'], {}],
  ['those of other work without a folder', 'bare smooth', NO_FOLDER, { 'sketch.txt': 'Round' }, ['art/robot']],
  ['those of other work that it uses', 'bare smooth', ['art/robot/sketch.txt', 'art/robot/shape.txt'], {}],
  ['those that Git LFS has yet to download', 'robot shape', ['art/robot/sketch.txt'], POINTER],
])(
  'a step names the earlier files that are not here, %s, and can still be Done',
  async (_, called, notHere, left, gone = notHere) => {
    const { name, stage } = robots.at(called);
    const step = async () => {
      await robots.stand();
      const { workflow } = await robots.asking.show({ name });
      return workflow?.steps.find(({ id }) => id === stage);
    };
    await robots.send(called, 'Smaller');
    expect(await step()).not.toHaveProperty('notHere');
    for (const file of gone) remove(`${robots.root}/${file}`);
    for (const [file, text] of Object.entries(left)) put(robots.root, file, text);
    expect(await step()).toMatchObject({ workflowProgress: 'in review', notHere });
    await robots.approve(called);
    expect(await step()).toMatchObject({ workflowProgress: 'done', notHere });
  },
);

test.each(['robot shape', 'bare smooth'])(
  'nobody sets a step to Done while nobody can read that %s is open again',
  async (called) => {
    await robots.send('bare smooth', 'Smaller');
    const letGo = await robots.openHeld(called);
    try {
      await expect(robots.approve('bare smooth')).rejects.toThrow('could not be opened');
    } finally {
      letGo();
    }
    expect((await robots.stand()).split(', ')[1]).toBe('in progress');
  },
);
