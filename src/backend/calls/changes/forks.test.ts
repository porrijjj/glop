/** Forks: work that goes on from a step of other work, which answers for everything below it. */
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { Project } from '#backend/cache/project.ts';
import { bakery, shut } from '#backend/calls/sample.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { staged } from '#backend/files/formats.ts';
import { fill, put, remove } from '#backend/files/sample.ts';
import { stagedThere } from './staged-here.ts';
import { stepCalled } from './step-called.ts';

const [bake] = EXTENSION.stages;
const [taste] = EXTENSION.validations;
const STAGES = ['sketch', 'shape', 'smooth'];
const extensions = [
  installed({
    stages: STAGES.map((id) => Object.assign({}, bake, { id, name: id })),
    types: [{ ...EXTENSION.types[0], stages: STAGES, optional: ['smooth'] }],
    tools: [],
    validations: [{ ...taste, on: ['whole'], stages: ['smooth'], required: false }],
  }),
];
const FINDS = () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions });

const STATUS = "select value from facts join items using (n) where id = ? and property = 'status'";

/** A robot with a fork on its shape, and another one on that. */
class Robots {
  readonly #bakery = bakery(FINDS);
  readonly #ids = new Map<string, string>();
  readonly #working = new Working(this.#bakery.asking);
  readonly root = this.#bakery.root;
  readonly asking = this.#bakery.asking;
  readonly end = this.#bakery.end;

  /** Such as "robot shape". */
  at(called: string) {
    const [name = '', stage = ''] = called.split(' ');
    return { name: this.#ids.get(name) ?? '', stage };
  }

  async add(name: string): Promise<void> {
    const asset = { type: 'asset', assetType: 'cake', name, folder: `art/${name}`, by: 'ann' };
    this.#ids.set(name, (await this.asking.add(asset)).row.id);
  }

  async approve(called: string): Promise<void> {
    const { name, stage } = this.at(called);
    const revision = await this.#working.revision(name, stage);
    await this.asking.move({ name, stage, revision, status: 'done', note: 'Good', ...THEO });
  }

  async send(called: string, text: string): Promise<void> {
    const file = `art/${called.replace(' ', '/')}.txt`;
    put(this.root, file, text);
    await this.#working.send(this.at(called), [file]);
  }

  async make(called: string, text: string): Promise<void> {
    await this.send(called, text);
    await this.approve(called);
  }

  /** As somebody else does, whose event another program still holds. Gives how it lets go. */
  async openHeld(called: string): Promise<() => void> {
    const [name = '', step = ''] = called.split(' ');
    const place = await this.placeOf(name);
    const [event] = fill(this.root, (all) => {
      all.happened(place, { what: 'moved', who: { name: 'Bo' }, step, to: 'in progress', note: 'Again' });
      return all.writes;
    });
    return shut(this.root, event?.place ?? '');
  }

  open = (called: string) => this.asking.move({ ...this.at(called), status: 'in progress', note: 'Again', by: 'Theo' });
  cancel = (name: string) =>
    this.asking.move({ name: this.#ids.get(name), status: 'canceled', note: 'Too big', by: 'Theo' });

  /** The folder of its record. */
  placeOf = (name: string): Promise<string> =>
    this.#bakery.here.ask('bakery', (now) => stagedThere(now, this.#ids.get(name) ?? '').saved.place);

  async forkFrom(name: string, below: string): Promise<void> {
    const { name: id, stage: step } = this.at(below);
    const place = `${await this.placeOf(name)}/work.json`;
    await this.#bakery.here.change('bakery', (_, all) => {
      all.edit(staged('asset'), place, (now) => ({
        ...now,
        steps: [{ stage: 'smooth' }],
        forked_from: { origin: { id, name: 'Robot' }, step, stage: 'smooth' },
      }));
      return () => {};
    });
  }

  /** Gives it arms made from a drawing by somebody. */
  async arms(called: string, author: string): Promise<void> {
    const file = `art/${called.split(' ')[0]}/arms.txt`;
    put(this.root, file, `By ${author}`);
    const fileInfo = { 'arms.txt': { sources: [{ name: 'Drawing', author }] } };
    await this.asking.attach({ ...this.at(called), files: [file], fileInfo, by: 'ann' });
  }

  /** Says what the legs of the last one were made from. */
  async legsFrom(source: string): Promise<void> {
    const file = 'art/walk/legs.txt';
    put(this.root, file, 'Bent');
    const fileInfo = { 'legs.txt': { sources: [{ file: source }] } };
    await this.asking.attach({ ...this.at('walk smooth'), files: [file], fileInfo, by: 'ann' });
  }

  /** The file that those legs were made from, and who drew that. */
  async credited(): Promise<(string | undefined)[]> {
    await this.#bakery.here.look('bakery');
    const { file } = await this.asking.file({ path: 'art/walk/legs.txt', name: this.at('walk').name });
    const [arms, drawing] = file.info.sources;
    return [arms?.file, drawing?.author];
  }

  /** The status of each, once somebody looked. */
  async stand(): Promise<string> {
    await this.#bakery.here.look('bakery');
    return this.#bakery.here.ask('bakery', ({ db }) =>
      [...this.#ids.values()].flatMap((id) => db.all<[string]>(STATUS, id)).join(', '),
    );
  }
}

let robots: Robots;
/** All of it is Done. */
beforeEach(async () => {
  robots = new Robots();
  for (const name of ['robot', 'bare', 'walk']) await robots.add(name);
  await robots.make('robot sketch', 'Round');
  await robots.make('robot shape', 'Round');
  await robots.forkFrom('bare', 'robot shape');
  await robots.forkFrom('walk', 'bare smooth');
  await robots.make('bare smooth', 'Without armor');
  await robots.make('walk smooth', 'Two steps');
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
  await robots.add('thin');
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

test('a fork can say that its files were made from those it has from below, also through another fork', async () => {
  const { asking } = robots;
  await robots.arms('robot sketch', 'Ann');
  await robots.make('robot sketch', 'Round');
  await robots.approve('robot shape');
  put(robots.root, 'art/walk/arms.txt', 'Rusty'); // nobody attached it, so it is none of its files
  await robots.legsFrom('arms.txt');
  await robots.stand();
  const { name } = robots.at('walk');
  expect((await asking.show({ name })).problems).toEqual([]);
  const file = 'art/walk/legs.txt';
  expect((await asking.file({ path: file, name })).file.info.sources).toMatchObject([
    { name: 'arms.txt', file: 'art/robot/arms.txt' },
    { name: 'Drawing', author: 'Ann', from: ['arms.txt'] },
  ]);
  const looks = { path: 'art/robot/arms.txt', name: 'arms.txt' };
  const revision = (await asking.show({ name })).workflow?.steps[0]?.revision;
  const alike = { validation: 'taste', outcome: 'pass', finding: 'Alike', evidence: [file], against: looks.path };
  await asking.result({ ...robots.at('walk smooth'), revision, ...alike, by: 'ann' });
  const { workflow } = await asking.show({ name });
  expect(workflow?.steps[0]?.validations[0]?.results).toMatchObject([{ compared: [{ reference: looks }] }]);
  await expect(robots.legsFrom('art/robot/ears.txt')).rejects.toThrow('ears.txt');
});

test('a source stays the one somebody named, whatever else has a file with the same name', async () => {
  const [ofRobot, ofBare] = [
    ['art/robot/arms.txt', 'Ann'],
    ['art/bare/arms.txt', 'Bo'],
  ];
  await robots.arms('robot sketch', 'Ann');
  await robots.legsFrom('arms.txt');
  await robots.arms('bare smooth', 'Bo');
  expect(await robots.credited()).toEqual(ofRobot);
  await expect(robots.legsFrom('arms.txt')).rejects.toThrow('Use art/bare/arms.txt or art/robot/arms.txt');
  await robots.legsFrom('art/bare/arms.txt');
  expect(await robots.credited()).toEqual(ofBare);
  await robots.legsFrom('art/robot/arms.txt');
  expect(await robots.credited()).toEqual(ofRobot);
  await robots.arms('walk smooth', 'Cleo');
  expect(await robots.credited()).toEqual(ofRobot);
  await robots.legsFrom('arms.txt');
  expect(await robots.credited()).toEqual(['art/walk/arms.txt', 'Cleo']);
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
    ['bare is forked from Robot, which is missing. Restore Robot from Git'],
  ],
  [
    'forked from its own fork',
    () => robots.forkFrom('robot', 'walk smooth'),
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
    } finally {
      letGo();
    }
    expect((await robots.stand()).split(', ')[1]).toBe('in progress');
  },
);
