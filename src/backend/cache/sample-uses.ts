/** Cakes that use files of each other, and that somebody changes again and again, for tests. */
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import * as formats from '#backend/files/formats.ts';
import { newId } from '#backend/files/ids.ts';
import * as places from '#backend/files/places.ts';
import { addProject, assetNamed, fill, newProject, put } from '#backend/files/sample.ts';
import { Random } from './random.ts';
import { EXTENSION } from './sample-extension.ts';
import { setTo } from './sample-steps.ts';

const MANY = 5;
const WHO = { name: 'Cy' };
const STEPS = ['bake', 'pack'] as const;

interface Cake {
  readonly id: string;
  readonly place: string;
  readonly folder: string;
}

export class RandomUses {
  readonly root = newProject();
  readonly #random: Random;
  readonly #cakes: Cake[] = [];
  #count = 0;

  /** The same number makes the same changes. Each cake uses the one before. */
  constructor(seed: number) {
    this.#random = new Random(seed);
    addProject(this.root, EXTENSION.id);
    for (let n = 0; n < MANY; n += 1) this.#add();
  }

  /** Everything that can matter to whatever uses a cake, and mostly somebody finishes one. */
  change(): void {
    this.#count += 1;
    this.#random.one([
      this.#finish,
      this.#finish,
      this.#finish,
      this.#finish,
      this.#goOn,
      this.#edit,
      this.#edit,
      this.#use,
      this.#use,
      this.#only,
      this.#loop,
      this.#cancel,
      this.#lose,
      this.#replace,
    ])();
  }

  #cake = (): Cake => this.#random.one(this.#cakes);

  /** From the first one that isn't Done, so that those that use it can be Done too. */
  readonly #finish = (): void => {
    const last = this.#random.below(MANY);
    for (const cake of this.#cakes.slice(0, last + 1)) for (const step of STEPS) setTo(this.root, cake, step, 'done');
  };

  readonly #goOn = (): void => {
    setTo(this.root, this.#cake(), this.#random.one(STEPS), 'in progress');
  };

  /** Without telling Glopper. */
  readonly #edit = (): void => {
    put(this.root, `${this.#cake().folder}/${this.#random.one(STEPS)}.txt`, `Number ${this.#count}`);
  };

  /** Uses some of those before it. */
  readonly #use = (): void => {
    const at = 1 + this.#random.below(MANY - 1);
    this.#choose(at, [...new Set([this.#random.below(at), this.#random.below(at)])]);
  };

  /** Takes away its own files, so that it only has those that it uses. They come back once somebody attaches them. */
  readonly #only = (): void => {
    const step = this.#random.one(STEPS);
    const files = [`${step}.txt`];
    const change = this.#random.one([{ removed: files }, { removed: files }, { files: [{ path: `${step}.txt` }] }]);
    const { place } = this.#cake();
    fill(this.root, (all) => all.happened(place, { what: 'attached', who: WHO, step, ...change }));
  };

  /** Uses one after it or itself, so that some often use themselves. */
  readonly #loop = (): void => {
    const at = this.#random.below(MANY);
    this.#choose(at, [at + this.#random.below(MANY - at)]);
  };

  /** One step of it uses a step of each of these. */
  #choose(at: number, others: readonly number[]): void {
    const own = this.#cakes[at];
    if (!own) return;
    const stage = this.#random.one(STEPS);
    const uses = others.flatMap((other) => {
      const { id } = this.#cakes[other] ?? {};
      return id === undefined ? [] : [{ id, name: 'Cake', step: this.#random.one([stage, stage, ...STEPS, 'gone']) }];
    });
    fill(this.root, (all) => {
      all.edit(formats.staged('asset'), places.textOf(own.place), (now) => ({
        ...now,
        name: `Cake ${this.#count}`,
        steps: now.steps.map((one) => (one.stage === stage ? { ...one, uses } : one)),
      }));
    });
  }

  readonly #cancel = (): void => {
    const { place } = this.#cake();
    const event = this.#random.one([
      { what: 'canceled', who: WHO, why: 'Burnt' },
      { what: 'resumed', who: WHO },
    ] as const);
    fill(this.root, (all) => all.happened(place, event));
  };

  readonly #lose = (): void => {
    rmSync(join(this.root, this.#cake().folder, `${this.#random.one(STEPS)}.txt`), { force: true });
  };

  /** With Glopper or by hand, and another one takes its place. */
  readonly #replace = (): void => {
    const at = this.#random.below(MANY);
    const [gone] = this.#cakes.splice(at, 1);
    if (gone && this.#random.below(2) === 0) fill(this.root, (all) => all.happened(gone.place, { what: 'deleted' }));
    else if (gone) rmSync(join(this.root, gone.place), { recursive: true });
    this.#add(at);
  };

  #add(at = this.#cakes.length): void {
    const below = this.#cakes[at - 1];
    const folder = `art/${newId()}`;
    const cake = fill(this.root, (all) => {
      const { id, place } = all.record(
        {
          ...assetNamed(`Cake ${this.#count}`),
          steps: STEPS.map((stage) => ({
            stage,
            ...(below && { uses: [{ id: below.id, name: 'Cake', step: stage }] }),
          })),
        },
        { what: 'created' },
      );
      all.own(folder, id);
      for (const step of STEPS)
        all.happened(place, { what: 'attached', who: WHO, step, files: [{ path: `${step}.txt` }] });
      return { id, place, folder };
    });
    for (const step of STEPS) put(this.root, `${folder}/${step}.txt`, `${step} of ${cake.id}`);
    this.#cakes.splice(at, 0, cake);
  }
}
