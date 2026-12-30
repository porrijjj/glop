/** Three robots for the tests of forks: one with a fork on its shape, and another one on that. */
import { EXTENSION, INSTALLED, installed } from '#backend/cache/sample-extension.ts';
import { bakery, shut } from '#backend/calls/sample.ts';
import { THEO, Working } from '#backend/calls/sample-steps.ts';
import { broughtBy } from '#backend/extensions/brought.ts';
import { staged } from '#backend/files/formats.ts';
import { fill, put } from '#backend/files/sample.ts';
import { stagedThere } from './staged-here.ts';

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
export const FINDS = () => ({ ...INSTALLED(), ...broughtBy(extensions, []), extensions });

export const STATUS = "select value from facts join items using (n) where id = ? and property = 'status'";

/** A robot with a fork on its shape, and another one on that. */
export class Robots {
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

  async forkFrom(name: string, below: string, takes: object = {}): Promise<void> {
    const { name: robot, stage: on } = this.at(below);
    const fork = { name: robot, stage: 'smooth', on, folder: `art/${name}`, by: 'ann', ...takes };
    this.#ids.set(name, (await this.asking.fork(fork)).row.id);
  }

  /** Nobody can do this with a command, only Git brings it in. */
  async loop(name: string, below: string): Promise<void> {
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

/** All of it is Done. */
export async function robotsMade(): Promise<Robots> {
  const robots = new Robots();
  await robots.add('robot');
  await robots.make('robot sketch', 'Round');
  await robots.make('robot shape', 'Round');
  await robots.forkFrom('bare', 'robot shape');
  await robots.forkFrom('walk', 'bare smooth');
  await robots.make('bare smooth', 'Without armor');
  await robots.make('walk smooth', 'Two steps');
  return robots;
}
