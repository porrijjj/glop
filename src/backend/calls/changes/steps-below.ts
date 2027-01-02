/** The earlier steps that a review of a step also looks at. Some of them can be of other work whose files it uses. */
import { currentStaged } from '#backend/files/current.ts';
import { goesThroughStages, isDeleted } from '#backend/files/read.ts';
import type { Sentence } from '#backend/rules/sentence.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Step } from '#backend/rules/shapes.ts';
import { lookedAtBelow } from '#backend/rules/stands-on.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { keyUsed, problemsInUsed, type Used, usedIn } from '#backend/rules/uses.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type StepHere, waitingFor } from './step-called.ts';

export interface Below {
  readonly step: Step;
  /** What the record is called that has it. */
  readonly name: string;
  /** The folder that its files are in. */
  readonly folder: string | undefined;
  /** The one that brings its stage. */
  readonly extension: string;
}

/** What others have at the steps that are used. Where one of those only uses files itself, they are where these are from. */
function* usedSteps({ others }: Pick<StepHere, 'others'>, used: readonly Used[]): Generator<Below> {
  const all = new Map(used.map((one) => [keyUsed(one), one]));
  // A map also goes through what is added on the way
  for (const { id, step: key } of all.values()) {
    const saved = others.record(id)?.value;
    if (!saved || isDeleted(saved) || !goesThroughStages(saved)) continue;
    const extension = extensionOf(saved.stagedType);
    for (const step of currentStaged(saved).work.steps) {
      if (keyOf(step) !== key) continue;
      yield { step, name: saved.text.name, folder: saved.folder, extension };
      for (const one of step.uses ?? []) if (one.step.split('.').at(-1) === step.stage) all.set(keyUsed(one), one);
    }
  }
}

/** All that says what a step is built on. */
export type Built = Pick<StepHere, 'type' | 'work' | 'saved' | 'others'>;

export function stepsBelow(own: Built, { given }: StepWorkflow): Below[] {
  const { type, work, saved } = own;
  const { folder } = saved;
  const used = [...usedIn(work).values()].filter((one) => Object.hasOwn(given.earlier ?? {}, keyUsed(one)));
  return [
    ...lookedAtBelow(work, given).map((step) => ({
      step,
      name: saved.text.name,
      folder,
      extension: type.extension.id,
    })),
    ...usedSteps(own, used),
  ];
}

/** What a step waits for, and why what it uses can't go on. `after` ends the first of these. */
export const whyWaiting = (own: StepHere, { waiting }: StepWorkflow, after: string): Sentence[] => [
  `${waitingFor(own, own.step, waiting)}${after}`,
  ...problemsInUsed(own.work),
];

/**
 * Why nobody can say anything yet that is also about what it uses. While that isn't Done, its files can be others than those
 * that this one stands on.
 */
export function whyNotYet(own: StepHere, { on }: StepWorkflow): string | undefined {
  const used = usedIn(own.work);
  const open = on.below.filter((key) => used.has(key) && used.get(key)?.says?.step?.isDone !== true);
  return open.length > 0 ? waitingFor(own, own.step, open) : undefined;
}
