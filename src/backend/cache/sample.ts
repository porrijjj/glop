/** A small project that somebody changes again and again, for tests. */
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as formats from '#backend/files/formats.ts';
import { newId } from '#backend/files/ids.ts';
import * as places from '#backend/files/places.ts';
import { ANN, addProject, addSample, addUser, fill, newProject, put, type Sample } from '#backend/files/sample.ts';
import { Random } from './random.ts';
import { discuss } from './sample-comments.ts';
import { EXTENSION, STATUSES, statusesWith } from './sample-extension.ts';
import { goOn } from './sample-steps.ts';

export { everything, madeAnew } from './sample-everything.ts';

const MOST = 3;
const WHO = { user: ANN };

export class RandomProject {
  readonly root = newProject();
  readonly #samples: Sample[] = [];
  readonly #random: Random;
  #count = 0;
  /** An event that Git is still writing. */
  #half: { readonly file: string; readonly text: string } | undefined;

  /** The same number makes the same changes, so a mistake comes back. */
  constructor(seed: number) {
    this.#random = new Random(seed);
    addProject(this.root, EXTENSION.id);
    this.#putStatuses('Doing');
    fill(this.root, (all) => {
      addUser(all, 'Ann', ANN);
    });
    this.#add();
  }

  /** Does something that people, agents or programs do. */
  change(): void {
    this.#count += 1;
    this.#random.one([
      this.#add,
      this.#remove,
      this.#move,
      this.#assign,
      this.#comment,
      this.#discuss,
      this.#discuss,
      this.#discuss,
      this.#rename,
      this.#gather,
      this.#use,
      this.#use,
      this.#attach,
      this.#attach,
      this.#attach,
      this.#work,
      this.#overwrite,
      this.#moveFiles,
      this.#break,
      this.#receive,
      this.#renameStatus,
      this.#hire,
      this.#renameUser,
      this.#define,
    ])();
  }

  #putStatuses(doing: string): void {
    put(this.root, places.STATUSES, JSON.stringify({ format: formats.statuses.number, ...statusesWith(doing) }));
  }

  #sample = (): Sample => this.#random.one(this.#samples);
  #task(): string {
    const { eggs, milk } = this.#sample();
    return this.#random.one([eggs, milk].filter(this.#isReadable)).place;
  }
  /** Nothing can happen to one whose text nobody can read, since only that says what it is. */
  #isReadable = ({ place }: Sample['milk']): boolean =>
    !readFileSync(join(this.root, places.textOf(place)), 'utf8').startsWith('<');

  /** Where the files of a sample are now. */
  #folder({ name }: Sample): string {
    const folder = join(this.root, 'art', name);
    return existsSync(folder) ? folder : `${folder}-moved`;
  }

  readonly #add = (): void => {
    if (this.#samples.length === MOST) return;
    const sample = fill(this.root, (all) => addSample(this.root, all, `lantern-${this.#count}`));
    const steps = [{ stage: 'bake' }, { stage: 'pack' }];
    fill(this.root, (all) => {
      all.edit(formats.staged('asset'), places.textOf(sample.lantern.place), (now) => ({ ...now, steps }));
    });
    this.#samples.push(sample);
  };

  /** With Glopper, or by hand. The files of the asset and the other task stay. */
  readonly #remove = (): void => {
    if (this.#samples.length < 2) return;
    const [sample] = this.#samples.splice(this.#random.below(this.#samples.length), 1);
    if (sample && this.#random.below(2) === 0) {
      const { eggs, lantern } = sample;
      fill(this.root, (all) => {
        all.happened(eggs.place, { what: 'deleted' });
        all.happened(lantern.place, { what: 'deleted' });
      });
      return;
    }
    for (const one of [sample?.eggs, sample?.lantern]) if (one) rmSync(join(this.root, one.place), { recursive: true });
  };

  readonly #move = (): void => {
    const to = this.#random.one(STATUSES);
    fill(this.root, (all) => all.happened(this.#task(), { what: 'moved', to }));
  };

  readonly #assign = (): void => {
    const to = this.#random.one([{ user: ANN }, null, { user: newId() }, { name: 'Di' }]);
    fill(this.root, (all) => all.happened(this.#task(), { what: 'assigned', to }));
  };

  readonly #comment = (): void => {
    const said = { what: 'commented', who: WHO, text: `Number ${this.#count}` } as const;
    fill(this.root, (all) => {
      all.happened(this.#task(), said);
      all.happened(this.#sample().lantern.place, said);
    });
  };

  readonly #discuss = (): void => {
    const { milk, lantern } = this.#sample();
    const of = this.#random.one([milk, lantern].filter(this.#isReadable));
    discuss(this.root, of, this.#random);
  };

  /** Also makes an epic of a task, or a task of an epic that has others. */
  readonly #rename = (): void => {
    const type = this.#random.one(['epic', 'task'] as const);
    const epic = this.#random.one([null, newId(), ...this.#samples.map(({ eggs }) => eggs.id)]);
    const name = `${this.#count % 12} eggs`;
    fill(this.root, (all) => {
      all.edit(formats.task, places.textOf(this.#samples[0]?.eggs.place ?? ''), (now) => ({
        ...now,
        name,
        type,
        properties: { ...now.properties, epic },
      }));
    });
  };

  readonly #gather = (): void => {
    const epics = this.#samples.filter(() => this.#random.below(3) === 0).map(({ eggs }) => eggs.id);
    const place = places.textOf(this.#sample().lantern.place);
    fill(this.root, (all) => {
      all.edit(formats.staged('asset'), place, (now) => ({
        ...now,
        properties: { ...now.properties, epic: epics.length === 0 ? null : epics },
      }));
    });
  };

  /** Uses a step of any other work, of itself, of what isn't there, or nothing any more. */
  readonly #use = (): void => {
    const others = this.#samples.map(({ lantern }) => lantern.id);
    const id = this.#random.one([...others, ...others, newId(), null]);
    const step = this.#random.one(['pack', 'pack', 'bake', 'base.bake', 'gone']);
    const stage = this.#random.one(['bake', 'pack']);
    fill(this.root, (all) => {
      all.edit(formats.staged('asset'), places.textOf(this.#sample().lantern.place), (now) => ({
        ...now,
        steps: now.steps.map(({ uses: _uses, ...one }) =>
          Object.assign(one, id !== null && one.stage === stage && { uses: [{ id, name: 'Lantern', step }] }),
        ),
      }));
    });
  };

  /** Often to something else than what it waits for. */
  readonly #attach = (): void => {
    const { id, place } = this.#sample().lantern;
    const [path, other] = this.#random.one([
      ['base.txt', 'top.txt'],
      ['top.txt', 'base.txt'],
    ] as const);
    const step = this.#random.one(['base.bake', 'top.bake', 'pack']);
    fill(this.root, (all) => {
      all.happened(place, { what: 'attached', who: WHO, step, files: [{ path }], removed: [other] });
    });
    goOn(this.root, { id, place }, step, this.#random);
  };

  readonly #work = (): void => {
    const sample = this.#sample();
    const event = { what: 'attached', who: WHO, step: 'pack', files: [{ path: 'idea.txt' }] } as const;
    fill(this.root, (all) => all.happened(sample.lantern.place, event));
    writeFileSync(join(this.#folder(sample), 'idea.txt'), `Idea ${this.#count}`);
  };

  /** Without telling Glopper. */
  readonly #overwrite = (): void => {
    const file = join(this.#folder(this.#sample()), this.#random.one(['base.txt', 'top.txt', 'idea.txt']));
    writeFileSync(file, 'more\n'.repeat(this.#count));
  };

  /** Windows refuses while Glopper has something in there open, so then the folder stays where it is. */
  readonly #moveFiles = (): void => {
    const sample = this.#sample();
    const home = join(this.root, 'art', sample.name);
    const now = this.#folder(sample);
    try {
      renameSync(now, now === home ? `${home}-moved` : home);
    } catch (error) {
      if (!String(error).includes('EPERM')) throw error;
    }
  };

  /** So that nobody can read it, and back again the next time. */
  readonly #break = (): void => {
    const file = join(this.root, places.textOf(this.#sample().milk.place));
    const text = readFileSync(file, 'utf8');
    writeFileSync(file, text.startsWith('<') ? text.slice(1) : `<${text}`);
  };

  /** Half of a new event, and the rest of it the next time. */
  readonly #receive = (): void => {
    if (this.#half) {
      const { file, text } = this.#half;
      this.#half = undefined;
      if (existsSync(file)) writeFileSync(file, text);
      return;
    }
    const { milk } = this.#sample();
    if (!this.#isReadable(milk)) return;
    const { place } = milk;
    const events = join(this.root, places.eventsOf(place));
    fill(this.root, (all) => all.happened(place, { what: 'moved', to: 'done' }));
    const file = join(events, readdirSync(events).toSorted().at(-1) ?? '');
    const text = readFileSync(file, 'utf8');
    this.#half = { file, text };
    writeFileSync(file, text.slice(0, text.length / 2));
  };

  readonly #renameStatus = (): void => {
    this.#putStatuses(`Doing ${this.#count}`);
  };

  readonly #renameUser = (): void => {
    fill(this.root, (all) => {
      all.edit(formats.user, places.newUser('Ann', ANN), (now) => ({ ...now, name: `Ann ${this.#count}` }));
    });
  };

  /** Adds a property, takes it out again, or calculates what records said themselves before. */
  readonly #define = (): void => {
    const own = { id: 'tray', name: 'Tray', kind: 'user' };
    const saved = { ...own, types: { task: 'saved', asset: 'saved' } };
    const calculated = {
      ...own,
      types: { task: { values: { through: 'epic', property: 'assignee' } }, asset: 'saved' },
    };
    const properties = this.#random.one([[], [saved], [calculated]]);
    fill(this.root, (all) => {
      all.edit(formats.task, places.textOf(this.#sample().eggs.place), (now) => ({
        ...now,
        properties: { ...now.properties, tray: ANN },
      }));
    });
    put(this.root, places.PROPERTIES, JSON.stringify({ format: formats.properties.number, properties }));
  };

  readonly #hire = (): void => {
    fill(this.root, (all) => {
      addUser(all, `Bo ${this.#count}`);
    });
  };
}
