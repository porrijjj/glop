/** The files of the steps of an asset, each with what is known about it there. */
import type { Now } from '#backend/cache/now.ts';
import { addressOf, asFile, evidenceOf, handedIn } from '#backend/rules/files.ts';
import { fileOutcome, fileWorkflow } from '#backend/rules/outcomes.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { validationsFor } from '#backend/rules/validations.ts';
import { dateFact, type Fact, type File, updated } from './facts.ts';
import { Files } from './files.ts';
import { openComments } from './open-comments.ts';
import type { AssetHere } from './saved.ts';

/** The files of a step, by where they stand in it. */
export type StepFiles = Record<'live' | 'files' | 'attachments', File[]>;

export class AssetFiles {
  readonly all: Files;
  readonly #own: AssetHere;
  /** Says that an answer names somebody. */
  readonly #mention: (id: string) => string;
  readonly #comments: ReturnType<typeof openComments>;

  constructor(now: Now, own: AssetHere, mention: (id: string) => string) {
    const { saved, here, asset } = own;
    const listed = [
      ...asset.steps.flatMap(handedIn),
      ...asset.steps.flatMap(({ live = [] }) => live.map(asFile)),
      ...asset.steps.flatMap(evidenceOf),
    ];
    this.all = new Files(now, saved.folder, listed, { properties: here.area.file_properties, past: own });
    this.#own = own;
    this.#mention = mention;
    this.#comments = openComments(saved);
  }

  #maker({ step }: StepWorkflow, name: string): Fact[] {
    if (!step.maker) return [];
    return [{ id: 'maker', name, kind: 'user', value: this.#mention(step.maker.by) }];
  }

  of(key: string, found: StepWorkflow): StepFiles {
    const { area } = this.#own.here;
    const { step } = found;
    const validations = validationsFor(area, this.#own.asset, step);
    const handIn = this.#own.saved.events.findLast((event) => event.what === 'handed in' && event.step === key);
    const by = [
      ...this.#maker(found, 'Handed in by'),
      ...(handIn ? [dateFact('handed-in', 'Handed in', handIn.at.getTime())] : []),
    ];
    const comments = (file: ListedFile) => this.#comments(key, addressOf(file));
    const shown = (file: ListedFile): File => {
      const outcome = fileOutcome(validations, found, addressOf(file));
      return Object.assign(
        this.all.show(file, { facts: () => by }),
        { workflow: fileWorkflow(validations, found, addressOf(file)), comments: comments(file) },
        outcome && { outcome },
      );
    };
    const maker = this.#maker(found, 'Made by');
    const live = (file: ListedFile): File =>
      Object.assign(this.all.show(file, { facts: (seen) => [...maker, ...updated(seen)] }), {
        comments: comments(file),
      });
    return {
      live: (step.live ?? []).map(asFile).map(live),
      files: (step.files ?? []).map(shown),
      attachments: (step.attachments ?? []).map(shown),
    };
  }
}
