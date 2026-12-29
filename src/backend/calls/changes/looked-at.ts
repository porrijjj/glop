/** Whether somebody looked at the files that a step has now, before they say something about them. */
import { goneFrom, placeIn } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import type { StepHere } from './step-called.ts';

const SHORT = 8;

/** Those of its files that are gone. */
export const goneOf = ({ step, saved: { folder = '' }, look }: StepHere): string[] =>
  goneFrom(step, { has: (path) => look(placeIn(folder, path)) !== undefined });

/** Refuses what somebody says about other files than those it has now. */
export function refuseOther({ title }: StepHere, { revision }: StepWorkflow, looked: string | undefined): void {
  if (looked === undefined) throw new Refused(`Specify which revision of ${title} you inspected`, 'revision');
  if (!revision.startsWith(looked.toLowerCase()))
    throw new Refused(
      `${title}: revision ${looked} is not the current one (${revision.slice(0, SHORT)}). Look at the current files first`,
    );
}

/** Refuses a result about files that aren't there. */
export function refuseUnseen(own: StepHere, found: StepWorkflow, looked: string | undefined): void {
  const { step, title, saved } = own;
  if ((step.files ?? step.supporting) === undefined)
    throw new Refused(`${title} of ${saved.text.name} has no files yet`);
  const gone = goneOf(own);
  if (gone.length > 0) throw new Refused(gone.map((path) => `Missing file ${path}`).join('\n'));
  refuseOther(own, found, looked);
}
