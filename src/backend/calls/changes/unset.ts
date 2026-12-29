/** Refuses a status that nobody can set for a step now, with everything that is in the way. */
import { Refused } from '#backend/cache/refused.ts';
import type { Obstacle } from '#backend/rules/conditions.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { type Asked, inWords, whyNot } from '#backend/rules/notes.ts';
import type { Validation } from '#backend/rules/shapes.ts';
import { deciding, lacksResult, validationsFor } from '#backend/rules/validations.ts';
import { goneOf, refuseOther } from './looked-at.ts';
import type { OwnSetter } from './reviewer.ts';
import type { Setting } from './status-called.ts';
import { type StepHere, waitingFor } from './step-called.ts';

const nameOf = (progress: string) => definitions.workflow_progress.find(({ id }) => id === progress)?.name ?? progress;

/** `looked` is the revision that a reviewer looked at. */
export function refuseUnset(own: StepHere, setting: Setting, setter: OwnSetter, looked: string | undefined): void {
  const { found, to, name, isReview } = setting;
  const { type, work, title, step, saved } = own;
  const asked: Asked = { type, work, found, gone: goneOf(own) };
  const words: Partial<Record<Obstacle, () => string[]>> = {
    'is waiting': () => [waitingFor(own, step, found.waiting)],
    'is not in review': () => [
      `It is ${nameOf(found.workflowProgress)}. ${
        found.workflowProgress === 'done' ? 'Set it to In progress with a note instead' : 'Set it to In review first'
      }`,
    ],
    'needs a note': () => ['Include a note explaining what needs to change'],
    'is their own work': () => [...setter.whyOwn],
    'is not theirs to review': () => [`Needs a review by ${type.approval.by.join(' or ')}`],
  };
  const why = whyNot(to, asked, setter).flatMap((one) => words[one]?.() ?? inWords(one, asked));
  const isLacking = (one: Validation) => one.required && lacksResult(one, step, found.results);
  const isToRun = validationsFor(type, work, step).some(
    (one) => isLacking(one) && deciding(one, type.tools) !== undefined,
  );
  if (why.length > 0) {
    const hint = to === 'done' && isToRun ? [`Run glopper validate ${saved.id} first`] : [];
    throw new Refused([`Cannot set ${title} to ${name}:`, ...why.map((one) => `- ${one}`), ...hint].join('\n'));
  }
  if (isReview) refuseOther(own, found, looked);
}
