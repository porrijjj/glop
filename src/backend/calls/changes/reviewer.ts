/** Whoever sets a status, with what the rules ask about them. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { whoOf } from '#backend/files/who.ts';
import { reviewerProblems } from '#backend/rules/makers.ts';
import type { Setter } from '#backend/rules/notes.ts';
import { makersIn } from '#backend/rules/step.ts';
import { signedBy, userTypeOf } from './signed.ts';
import type { Setting } from './status-called.ts';
import type { StepHere } from './step-called.ts';

export interface OwnSetter extends Setter {
  /** Why it is their own work, if it is. */
  readonly whyOwn: readonly string[];
}

/** Of anything but a review nobody asks who sets it. */
export const ANYBODY: OwnSetter = { hasNote: true, isOwnWork: false, whyOwn: [], mayReview: true };

export function reviewerOf(now: Before, own: StepHere, { found, to }: Setting, takes: TakesOf<'move'>) {
  const { type, step } = own;
  const who = signedBy(now, takes);
  const kind = userTypeOf(now, who, takes.userType);
  const makers = makersIn({ step, given: found.given });
  const whyOwn = reviewerProblems(now.setup.users, { id: '', at: '', to, who: whoOf(who), kind, makers });
  const setter: OwnSetter = {
    hasNote: takes.note !== undefined,
    isOwnWork: whyOwn.length > 0,
    whyOwn,
    mayReview: type.approval.by.includes(kind),
  };
  return { who, kind, setter };
}
