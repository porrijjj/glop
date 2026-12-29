/** What a result says, and what it is about. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { fileCalled } from './file-called.ts';
import { shownBy } from './shown-by.ts';
import { signedIfKnown } from './signed.ts';
import type { StepHere } from './step-called.ts';
import { validationCalled } from './validation-called.ts';

type Takes = TakesOf<'result'>;

const aboutOf = (own: StepHere, takes: Takes) => ({
  ...validationCalled(own, takes),
  ...(takes.file !== undefined && fileCalled(own, takes.file)),
  ...(takes.where !== undefined && { where: takes.where }),
});

/** All that the result says, and who says it. */
export function saidBy(now: Before, own: StepHere, takes: Takes, all: Change) {
  const evidence = shownBy(own, takes, all);
  const { outcome, finding } = takes;
  const said = { ...aboutOf(own, takes), outcome, finding, ...(evidence.length > 0 && { evidence }) };
  return { said, signed: signedIfKnown(now, takes), evidence };
}
