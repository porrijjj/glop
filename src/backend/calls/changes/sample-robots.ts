/** Robots that use the files of each other, for tests. */
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { type Bakery, bakery, shut } from '#backend/calls/sample.ts';
import { once } from '#backend/calls/sample-once.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { staged } from '#backend/files/formats.ts';
import { fill, put } from '#backend/files/sample.ts';
import { stagedThere } from './staged-here.ts';

const [bake] = EXTENSION.stages;
const [taste] = EXTENSION.validations;
const [type] = EXTENSION.types;
const STAGES = ['sketch', 'shape', 'smooth'];
/** What a stage says besides: a part waits for the whole before smooth, and nobody reviews rest. */
const HOW: Readonly<Record<string, object>> = { smooth: { parts_wait_for: 'whole' }, rest: { approval: null } };
/** For each of its stages the steps of others that it uses, such as "robot shape". */
type Uses = Readonly<Record<string, readonly string[]>>;
/** `more` are stages that every robot gets besides. */
const extensionsWith = (more: readonly string[]) => [
  installed({
    stages: [...STAGES, ...more, 'rest', 'steps'].map((id) => Object.assign({}, bake, { id, name: id }, HOW[id])),
    types: [
      { ...type, stages: [...STAGES, ...more], optional: ['smooth'] },
      { ...type, id: 'dance', name: 'Dance', stages: ['rest', 'steps'], optional: ['rest'] },
    ],
    tools: [],
    validations: [{ ...taste, on: ['whole'], stages: ['smooth'], required: false }],
  }),
];
export const findsWith = (...more: readonly string[]) => {
  const extensions = extensionsWith(more);
  return () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions });
};
export const FINDS = findsWith();

export const STATUS = "select value from facts join items using (n) where id = ? and property = 'status'";

export class Robots {
  readonly #bakery: Bakery;
  /** Of each by its name. */
  readonly #ids: Map<string, string>;
  readonly #working: Working;
  readonly root: string;
  readonly asking: Bakery['asking'];
  readonly end: () => void;

  constructor(project: Bakery, ids: ReadonlyMap<string, string> = new Map()) {
    this.#bakery = project;
    this.#ids = new Map(ids);
    this.#working = new Working(project.asking);
    ({ root: this.root, asking: this.asking, end: this.end } = project);
  }

  get ids(): ReadonlyMap<string, string> {
    return this.#ids;
  }

  /** Such as "robot shape" or "robot head.shape". */
  at(called: string) {
    const [name = '', step = ''] = called.split(' ');
    const [stage = '', part] = step.split('.').toReversed();
    return { name: this.#ids.get(name) ?? '', stage, ...(part !== undefined && { part }) };
  }

  async add(name: string, assetType = 'cake'): Promise<void> {
    const asset = { type: 'asset', assetType, name, folder: `art/${name}`, by: 'ann' };
    this.#ids.set(name, (await this.asking.add(asset)).row.id);
  }

  async approve(called: string): Promise<void> {
    const at = this.at(called);
    const revision = await this.#working.revision(at.name, called.split(' ')[1] ?? '');
    await this.asking.move({ ...at, revision, status: 'done', note: 'Good', ...THEO });
  }

  /** The first file of a stage that only uses others. Before that there is nothing to do in it. */
  async begin(called: string, text = 'Own'): Promise<void> {
    const file = `art/${called.replace(' ', '/')}.txt`;
    put(this.root, file, text);
    await this.asking.attach({ ...this.at(called), files: [file], by: 'ann' });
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

  /** A stage that nobody reviews. */
  async finish(called: string, text: string): Promise<void> {
    await this.begin(called, text);
    await this.asking.move({ ...this.at(called), status: 'done', by: 'ann' });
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

  /** Has each of these stages use steps of others. Without any it stops. */
  async use(name: string, uses: Uses): Promise<void> {
    for (const [stage, steps] of Object.entries(uses)) {
      const called = steps.map((step) => Object.values(this.at(step)).join('/'));
      await this.asking.plan({ name: this.at(name).name, stage, uses: called });
    }
  }

  /** Has the first of these use the second, although no command would. A merge can bring that. */
  async merge(first: string, second: string): Promise<void> {
    const [own, other] = [this.at(first), this.at(second)];
    const place = `${await this.placeOf(first.split(' ')[0] ?? '')}/work.json`;
    const uses = [{ id: other.name, name: 'Robot', step: other.stage }];
    fill(this.root, (all) => {
      all.edit(staged('asset'), place, (now) => ({
        ...now,
        steps: now.steps.map((one) => (one.stage === own.stage ? { ...one, uses } : one)),
      }));
    });
  }

  /** How far each of its steps is. */
  async steps(name: string): Promise<string> {
    await this.#bakery.here.look('bakery');
    const [, ...steps] = await this.#working.progress(this.at(name).name);
    return steps.join(', ');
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

const made = once(FINDS, async () => {
  const project = bakery(FINDS);
  const robots = new Robots(project);
  for (const name of ['robot', 'bare', 'walk']) await robots.add(name);
  await robots.make('robot sketch', 'Round');
  await robots.make('robot shape', 'Round');
  await robots.use('bare', { sketch: ['robot sketch'], shape: ['robot shape'] });
  await robots.make('bare smooth', 'Without armor');
  await robots.use('walk', { sketch: ['bare sketch'], shape: ['bare shape'], smooth: ['bare smooth'] });
  await robots.begin('walk smooth');
  await robots.make('walk smooth', 'Two steps');
  return [project, robots.ids];
});
/** A robot, another one from its shape, and one that uses all of that and changes it. All of it is Done. */
export const robotsMade = async (): Promise<Robots> => new Robots(...(await made.copy()));
