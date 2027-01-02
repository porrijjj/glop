/** Refuses a status that nobody can set for a step now, with everything that is in the way. */
import { Refused } from '#backend/cache/refused.ts';
import type { Obstacle } from '#backend/rules/conditions.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { type Asked, inWords, whyNot } from '#backend/rules/notes.ts';
import { inLines, type Sentence, within } from '#backend/rules/sentence.ts';
import { hintsFor } from './hints.ts';
import { awayOf, goneOf, refuseOther } from './looked-at.ts';
import type { OwnSetter } from './reviewer.ts';
import type { Setting } from './status-called.ts';
import { whyWaiting } from './steps-below.ts';

const nameOf = (progress: string) => definitions.workflow_progress.find(({ id }) => id === progress)?.name ?? progress;

const comesBack = (waiting: readonly string[]) =>
  `. It returns to In review once ${waiting.length > 1 ? 'those steps are' : 'that step is'} Done, and can be reviewed then`;

/** `looked` is the revision that a reviewer looked at. */
export function refuseUnset(
  own: Parameters<typeof refuseOther>[0],
  setting: Setting,
  setter: OwnSetter,
  looked: string | undefined,
): void {
  const { found, to, name, isReview, overridden = {} } = setting;
  const { type, work, title, step } = own;
  const asked: Asked = { type, work, found, gone: goneOf(own), away: awayOf(own), overridden: Object.keys(overridden) };
  const words: Partial<Record<Obstacle, () => Sentence[]>> = {
    // Somebody who reopens an earlier step during a review would otherwise think that the review is lost
    'is waiting': () =>
      whyWaiting(own, found, isReview && step.status?.to === 'in review' ? comesBack(found.waiting) : ''),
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
  if (why.length > 0) {
    const all = why.map((one) => within(one, (said) => `- ${said}`));
    throw new Refused(inLines([`Cannot set ${title} to ${name}:`, ...all, ...hintsFor(own, setting, setter)]));
  }
  if (isReview) refuseOther(own, found, looked);
}
