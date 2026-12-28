/** What keeps an approval from being saved once it is known where its step would then stand. */
import { lookFor } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { lostEvidence } from '#backend/rules/disk.ts';
import { approvalProblems } from '#backend/rules/notes.ts';
import { inLines, within } from '#backend/rules/sentence.ts';
import type { StagedWork, StagedType, Step, Validation } from '#backend/rules/shapes.ts';
import { resultsFor, validationsFor, withoutResult, worst } from '#backend/rules/validations.ts';
import type { checkStaged } from './checked.ts';
import type { StepHere } from './step-called.ts';

type After = ReturnType<typeof checkStaged>;

/** The validations somebody only has to run before they approve. Nothing helps while another one failed. */
function lackingAt(type: StagedType, work: StagedWork, step: Step): Validation[] {
  const validations = validationsFor(type, work, step);
  return worst(resultsFor(validations, step)) === 'fail' ? [] : withoutResult(validations, step);
}

/** An approval that leaves the step where it is only looks like one. */
function refuseIdle({ type, key }: StepHere, { now, work, problems }: After): void {
  const found = now?.steps.get(key);
  const why = found?.step.report?.review ? approvalProblems(type, work, found) : problems;
  if (why.length === 0) return;
  const says = within(inLines(why, ', '), (one) => `Approval not saved: ${one}`);
  const lacking = found ? lackingAt(type, work, found.step) : [];
  const results = lacking.length > 1 ? 'results' : 'result';
  const hint = `Record the missing ${results} yourself with glopper result, then approve`;
  throw new Refused([says, ...(lacking.length > 0 ? [hint] : [])]);
}

/** It counts on what the results of its step show, so their evidence has to be what somebody recorded. */
function refuseLost({ type, key, saved, look }: StepHere, { now, work }: After): void {
  const step = now?.steps.get(key)?.step;
  if (!step) return;
  const found = lookFor({ ...work, steps: [step] }, saved.folder ?? '', { look });
  const lost = lostEvidence(resultsFor(validationsFor(type, work, step), step), found);
  if (lost.length > 0)
    throw new Refused(
      [...lost.map((one) => `${key}: ${one}`), 'Restore the file or record a new result before approving'].join('\n'),
    );
}

export function refuseUnearned(own: StepHere, after: After): void {
  refuseIdle(own, after);
  refuseLost(own, after);
}
