/** What is no longer as it was when somebody set the status of a step. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import { isAddress } from '#backend/rules/files.ts';
import { otherFiles } from '#backend/rules/other-files.ts';
import { sinceDone } from '#backend/rules/since.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import type { Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';

type ChangedFiles = NonNullable<Step['edited']>['changed'];

/** What changed around the files that it was last done with, when it still has the same. */
function sameIn(key: string, found: StepWorkflow, { work, history }: StagedHere): Pick<Step, 'same'> {
  const status = history.statuses(key).findLast(({ to, given }) => to === 'done' && given !== undefined);
  if (!status || found.workflowProgress === 'waiting' || found.workflowProgress === 'done') return {};
  const { files, earlier, values } = sinceDone({ ...found, work }, { ...found, step: { ...found.step, status } });
  return files || earlier.length + values.length === 0
    ? {}
    : { same: { steps: [...earlier], properties: [...values] } };
}

/** Which of its own files are others than those that its status was given for. None when nobody saved which those were. */
function othersOf(key: string, { step }: StepWorkflow, { saved }: StagedHere): ChangedFiles {
  const given = step.status?.given?.files;
  const then = saved.events.findLast(
    (event) => event.what === 'moved' && event.step === key && event.given?.files === given && 'files' in event,
  );
  if (given === undefined || then?.what !== 'moved') return [];
  return otherFiles(then, step).map(({ path, became }) => ({
    path: isAddress(path) ? path : placeIn(saved.folder ?? '', path),
    became,
  }));
}

/** Why its status doesn't count, or what is no longer what somebody set it for. */
export function changedIn(
  key: string,
  found: StepWorkflow,
  own: StagedHere,
  reviews: Reviews,
): Pick<Step, 'since' | 'same' | 'edited' | 'wrong'> {
  const { workflowProgress, isLocked, since, wrong } = found;
  if (workflowProgress === 'in review' && wrong.length > 0) return { wrong: [...wrong] };
  const isEdited = workflowProgress === 'in review' && !isLocked;
  if (!isEdited && workflowProgress !== 'changed') return sameIn(key, found, own);
  const { files, earlier, values, others } = since;
  const now = new Set(found.results.map(({ id }) => id));
  const results = reviews.results(reviews.seen(key).filter(({ id }) => !now.has(id)));
  const changed = files || isEdited ? othersOf(key, found, own) : [];
  if (isEdited) return { edited: { changed, results } };
  return { since: { files, changed, steps: [...earlier], others: [...others], properties: [...values], results } };
}
