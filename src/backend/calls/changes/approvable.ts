/** What keeps an approval from being saved once it is known where its step would then stand. */
import { lookFor } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { lostEvidence } from '#backend/rules/disk.ts';
import { approvalProblems, stillOpen } from '#backend/rules/notes.ts';
import { inLines, within } from '#backend/rules/sentence.ts';
import type { StagedWork, StagedType, Step, Validation } from '#backend/rules/shapes.ts';
import { resultsFor, unsettled, validationsFor, withoutResult, worst } from '#backend/rules/validations.ts';
import type { checkStaged } from './checked.ts';
import type { judgedStep } from './judged.ts';
import type { StepHere } from './step-called.ts';

type After = ReturnType<typeof checkStaged>;
type JudgedHere = ReturnType<typeof judgedStep>;

/** The results an approval is about. What is signed off for these files already stays so. */
export const signedOff = ({ results, unsigned }: Pick<JudgedHere, 'results' | 'unsigned'>): string[] =>
  unsigned.length > 0 ? unsigned : results.map(({ id }) => id);

/** The open results that the type doesn't let anybody approve today. Those approved before count as they did then. */
function openAt(own: JudgedHere, { work }: After): string[] {
  const { type, step } = own;
  const signed = new Set(signedOff(own));
  const results = own.results.filter(({ id }) => signed.has(id)).map(({ result }) => result);
  const about = { stage: step.stage, report: { revision: '', results } };
  return unsettled(type, validationsFor(type, work, step), about).map(stillOpen);
}

/** The validations somebody only has to run before they approve. Nothing helps while another one failed. */
function lackingAt(type: StagedType, work: StagedWork, step: Step): Validation[] {
  const validations = validationsFor(type, work, step);
  return worst(resultsFor(validations, step)) === 'fail' ? [] : withoutResult(validations, step);
}

/** An approval that leaves the step where it is only looks like one. */
function refuseIdle(own: JudgedHere, after: After): void {
  const { type, key } = own;
  const { now, work, problems } = after;
  const found = now?.steps.get(key);
  // Approved again, one that is done already stays as it is
  const isStrict = own.stands?.get(key)?.workflowProgress !== 'done';
  const why = found?.step.report?.review
    ? [...approvalProblems(type, work, found, isStrict), ...openAt(own, after)]
    : problems;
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

export function refuseUnearned(own: JudgedHere, after: After): void {
  refuseIdle(own, after);
  refuseLost(own, after);
}
