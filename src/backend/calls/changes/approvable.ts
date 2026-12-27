/** What keeps an approval from being saved once it is known where its step would then stand. */
import { lookFor } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { lostEvidence } from '#backend/rules/disk.ts';
import { approvalProblems } from '#backend/rules/notes.ts';
import { inLines, within } from '#backend/rules/sentence.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { checkAsset } from './checked.ts';
import type { StepHere } from './step-called.ts';

type After = ReturnType<typeof checkAsset>;

/** An approval that leaves the step where it is only looks like one. */
function refuseIdle({ type, key }: StepHere, { now, asset, problems }: After): void {
  const found = now?.steps.get(key);
  const why = found?.step.report?.review ? approvalProblems(type, asset, found) : problems;
  if (why.length > 0) throw new Refused(within(inLines(why, ', '), (one) => `Approval not saved: ${one}`));
}

/** It counts on what the results of its step show, so their evidence has to be what somebody recorded. */
function refuseLost({ type, key, saved, look }: StepHere, { now, asset }: After): void {
  const step = now?.steps.get(key)?.step;
  if (!step) return;
  const found = lookFor({ ...asset, steps: [step] }, saved.folder ?? '', { look });
  const lost = lostEvidence(resultsFor(validationsFor(type, asset, step), step), found);
  if (lost.length > 0)
    throw new Refused(
      [...lost.map((one) => `${key}: ${one}`), 'Restore the file or record a new result before approving'].join('\n'),
    );
}

export function refuseUnearned(own: StepHere, after: After): void {
  refuseIdle(own, after);
  refuseLost(own, after);
}
