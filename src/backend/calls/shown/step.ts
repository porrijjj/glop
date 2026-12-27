/** A step of an asset with everything somebody needs to work on it or to review it. */
import { approvalProblems, tagsNeeded } from '#backend/rules/notes.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { contentOf, currentReport } from '#backend/rules/revision.ts';
import { standing, type StepWorkflow } from '#backend/rules/steps.ts';
import { toolsFor } from '#backend/rules/validations.ts';
import type { Reports } from './reports.ts';
import { jsonOf } from './results.ts';
import type { AssetHere } from './saved.ts';
import type { Step } from './stages.ts';
import { foundOf } from './validations.ts';

const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** What was made, by whom, and who works on it now. */
const madeOf = ({ step, revision }: StepWorkflow, by: StepWorkflow['step']['maker'], reports: Reports) => {
  const [maker, assignee] = [step.maker, by].map((one) => one && reports.who(one));
  return {
    ...(step.note !== undefined && { note: step.note }),
    ...(step.files && { revision }),
    ...(maker && { maker }),
    ...(assignee && { assignee }),
    ...(step.data && { data: jsonOf(step.data) }),
  };
};

/** Whether a step has other files now than were handed in for it. */
function isEdited({ asset, recorded }: AssetHere, key: string): boolean {
  const [now, then] = [asset, recorded].map(({ steps }) => steps.find((one) => keyOf(one) === key));
  return now?.files !== undefined && then !== undefined && contentOf(now) !== contentOf(then);
}

/** While its own files are others too, that is what to know first. */
const newerThan = (own: AssetHere, key: string) =>
  isEdited(own, key) ? [] : own.history.newerThan(key, own.today?.below.get(key) ?? [], (step) => isEdited(own, step));

/**
 * What a review would be refused for. Nothing that was found about earlier files counts for that. With `isFresh` it says
 * nothing about validations, since that would give away what others found.
 */
function needsOf(own: AssetHere, found: StepWorkflow, isFresh: boolean): string[] {
  const { report: _, ...step } = found.step;
  const { type, asset } = own;
  const isCurrent = currentReport(found.step, found.revision) !== undefined;
  const needs = isFresh
    ? tagsNeeded(standing(type, asset, step, found.revision))
    : approvalProblems(type, asset, isCurrent ? found : { ...found, step });
  return [...(isEdited(own, keyOf(step)) ? ['hand in the current files first'] : []), ...needs].map(sentence);
}

/** `stage` is its stage by the ID that has in the project, and `before` the steps whose approvals matter to it. */
export function stepOf(
  own: AssetHere,
  [key, found]: readonly [string, StepWorkflow],
  { stage, before, isFresh }: { readonly stage: string; readonly before: readonly string[]; readonly isFresh: boolean },
  files: Pick<Step, 'live' | 'files' | 'attachments'>,
  reports: Reports,
): Step {
  const { asset, type } = own;
  const { step, workflow, waiting } = found;
  return {
    id: key,
    stage,
    ...(step.part !== undefined && { part: step.part }),
    workflow,
    before: [...before],
    waiting: [...waiting],
    newer: newerThan(own, key),
    open: !asset.canceled && workflow !== 'waiting' && workflow !== 'done',
    needs: needsOf(own, found, isFresh),
    inherited: asset.fork?.inherited[key] !== undefined,
    ...files,
    ...madeOf(found, own.history.assignee(key), reports),
    tools: toolsFor(type, asset, step).map(({ id, name, use, args }) =>
      Object.assign({ id, name, use }, args !== undefined && { args }),
    ),
    ...foundOf(own, found, reports),
    earlier: reports.earlier(key),
  };
}
