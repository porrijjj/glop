/** The files of the steps of a record, each with what is known about it there. */
import type { Now } from '#backend/cache/now.ts';
import { filesIn } from '#backend/files/ever.ts';
import { calledOf } from '#backend/files/who.ts';
import { addressOf } from '#backend/rules/files.ts';
import { fileOutcome } from '#backend/rules/outcomes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { dateFact, type Fact, type File } from './facts.ts';
import { Files } from './files.ts';
import { openComments } from './open-comments.ts';
import type { StagedHere } from './saved.ts';

/** The files of a step, by where they stand in it. */
export type StepFiles = Record<'files' | 'supporting', File[]>;

type ListedFile = NonNullable<StepWorkflow['step']['files']>[number];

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

  /** Who attached a file last, and when. */
  #attached(key: string, called: string): Fact[] {
    const event = this.#own.saved.events.findLast(
      (one) => one.what === 'attached' && one.step === key && filesIn(one).some((file) => addressOf(file) === called),
    );
    if (!event?.who) return [];
    return [
      { id: 'attached-by', name: 'Attached by', kind: 'user', value: this.#mention(calledOf(event.who)) },
      dateFact('attached', 'Attached', event.at.getTime()),
    ];
  }

  of(key: string, found: StepWorkflow): StepFiles {
    const { step, workflowProgress } = found;
    const shown = (file: ListedFile): File => {
      const called = addressOf(file);
      const outcome = fileOutcome(this.#own, found, file);
      return Object.assign(
        this.all.show(file, { facts: () => this.#attached(key, called) }),
        { workflowProgress, comments: this.#comments(key, called) },
        outcome && { outcome },
      );
    };
    return { files: (step.files ?? []).map(shown), supporting: (step.supporting ?? []).map(shown) };
  }
}
