/** The files of the steps of a record, each with what is known about it there. */
import type { Now } from '#backend/cache/now.ts';
import { addressOf, asFile } from '#backend/rules/files.ts';
import { fileOutcome, fileProgress } from '#backend/rules/outcomes.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { validationsFor } from '#backend/rules/validations.ts';
import { dateFact, type Fact, type File } from './facts.ts';
import { Files } from './files.ts';
import { openComments } from './open-comments.ts';
import type { StagedHere } from './saved.ts';

/** The files of a step, by where they stand in it. */
export type StepFiles = Record<'live' | 'files' | 'attachments', File[]>;

export class StagedFiles {
  readonly all: Files;
  readonly #own: StagedHere;
  /** Says that an answer names somebody. */
  readonly #mention: (id: string) => string;
  readonly #comments: ReturnType<typeof openComments>;

  constructor(now: Now, own: StagedHere, mention: (id: string) => string) {
    const { saved, here, files } = own;
    this.all = new Files(now, saved.folder, files, { properties: here.extension.file_properties, past: () => own });
    this.#own = own;
    this.#mention = mention;
    this.#comments = openComments(saved);
  }

  of(key: string, found: StepWorkflow): StepFiles {
    const { type, work } = this.#own;
    const { step } = found;
    const validations = validationsFor(type, work, step);
    const handIn = this.#own.saved.events.findLast((event) => event.what === 'handed in' && event.step === key);
    const { maker } = step;
    const by: Fact[] = [
      ...(maker ? [{ id: 'maker', name: 'Handed in by', kind: 'user', value: this.#mention(maker.by) } as const] : []),
      ...(handIn ? [dateFact('handed-in', 'Handed in', handIn.at.getTime())] : []),
    ];
    const comments = (file: ListedFile) => this.#comments(key, addressOf(file));
    const shown = (file: ListedFile): File => {
      const outcome = fileOutcome(validations, found, addressOf(file));
      return Object.assign(
        this.all.show(file, { facts: () => by }),
        { workflowProgress: fileProgress(validations, found, addressOf(file)), comments: comments(file) },
        outcome && { outcome },
      );
    };
    // Nobody knows who made these, so it doesn't say
    const live = (file: ListedFile): File => Object.assign(this.all.show(file), { comments: comments(file) });
    return {
      live: (step.live ?? []).map(asFile).map(live),
      files: (step.files ?? []).map(shown),
      attachments: (step.attachments ?? []).map(shown),
    };
  }
}
