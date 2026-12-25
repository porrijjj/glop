/** A step of an asset with everything somebody needs to work on it or to review it. */
import { approvalProblems } from '#backend/rules/notes.ts';
import { currentReport } from '#backend/rules/revision.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { toolsFor } from '#backend/rules/validations.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';
import type { Reports } from './reports.ts';
import { jsonOf } from './results.ts';
import type { AssetHere } from './saved.ts';
import { validationsOf } from './validations.ts';

type Step = NonNullable<Given<(typeof show)['gives']>['asset']>['steps'][number];

const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** What was made, and by whom. */
const madeOf = ({ step, revision }: StepWorkflow, reports: Reports) => {
  const maker = step.files && step.maker && reports.who(step.maker);
  return {
    ...(step.note !== undefined && { note: step.note }),
    ...(step.files && { revision }),
    ...(maker && { maker }),
    ...(step.data && { data: jsonOf(step.data) }),
  };
};

/** `stage` is its stage by the ID that has in the project. */
export function stepOf(
  own: AssetHere,
  [key, found]: readonly [string, StepWorkflow],
  stage: string,
  files: Pick<Step, 'live' | 'files' | 'attachments'>,
  reports: Reports,
): Step {
  const { asset, here } = own;
  const { step, workflow, revision, waiting, reopened } = found;
  const review = step.report?.review;
  const earlier = review ? undefined : reports.earlier(key);
  return {
    id: key,
    stage,
    ...(step.part !== undefined && { part: step.part }),
    workflow,
    waiting: [...waiting],
    open: !asset.canceled && workflow !== 'waiting' && workflow !== 'done',
    needs: approvalProblems(here.area, asset, found).map(sentence),
    inherited: asset.fork?.inherited[key] !== undefined,
    ...files,
    ...madeOf(found, reports),
    tools: toolsFor(here.area, asset, step).map(({ id, name, use, args }) =>
      Object.assign({ id, name, use }, args !== undefined && { args }),
    ),
    validations: validationsOf(own, found, reports),
    ...(review && { review: reports.review(review) }),
    current: currentReport(step, revision) !== undefined,
    ...(earlier && { earlier }),
    reopened: reopened.map(({ id }) => id),
  };
}
