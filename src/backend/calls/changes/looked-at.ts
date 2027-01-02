/** Whether somebody looked at the files that a step has now, before they say something about them. */
import { goneFrom, placeIn } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { whyAway } from '#backend/rules/disk.ts';
import { attachedTo, withoutLinks } from '#backend/rules/files.ts';
import type { Validation } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { looksAtStep, validationsFor } from '#backend/rules/validations.ts';
import type { StepHere } from './step-called.ts';
import { type Built, stepsBelow, whyNotYet } from './steps-below.ts';

const SHORT = 8;

/** Those of its files that are gone. */
export const goneOf = ({ step, saved: { folder = '' }, look }: Pick<StepHere, 'step' | 'saved' | 'look'>): string[] =>
  goneFrom(step, { has: (path) => look(placeIn(folder, path)) !== undefined });

/** Those that are in a folder outside which this computer doesn't have. */
export const awayOf: typeof goneOf = ({ step, saved: { folder = '' }, look }) =>
  goneFrom(step, { has: (path) => look(placeIn(folder, path))?.isAway !== true });

/** The same of the earlier steps it is built on. */
const awayBelow = (own: Built & Pick<StepHere, 'look'>, found: StepWorkflow): string[] =>
  stepsBelow(own, found).flatMap(({ step, folder }) =>
    awayOf({ step, saved: { ...own.saved, folder }, look: own.look }),
  );

/** Where those of the earlier steps it is built on are, each once. While nobody knows the folder of a record, none of its files are there, and only its name says which those are. */
export function goneBelow(own: Built & Pick<StepHere, 'look'>, found: StepWorkflow): string[] {
  const { look } = own;
  const all = stepsBelow(own, found).flatMap(({ step, name, folder }) =>
    folder === undefined
      ? withoutLinks(attachedTo(step)).map(({ path }) => `${path} from ${name}`)
      : goneOf({ step, saved: { ...own.saved, folder }, look }).map((path) => placeIn(folder, path)),
  );
  return [...new Set(all)];
}

/** Refuses what somebody says about other files than those it has now. */
export function refuseOther({ title }: StepHere, { revision }: StepWorkflow, looked: string | undefined): void {
  if (looked === undefined) throw new Refused(`Specify which revision of ${title} you inspected`, 'revision');
  if (!revision.startsWith(looked.toLowerCase()))
    throw new Refused(
      `${title}: revision ${looked} is not the current one (${revision.slice(0, SHORT)}). Look at the current files first`,
    );
}

/** Why nobody can say anything about the earlier files that these validations look at, such as that one is gone. Empty when everybody can. */
export function whyUnseen(own: StepHere, found: StepWorkflow, validations: readonly Validation[]): string {
  if (looksAtStep(validations)) return '';
  return whyNotYet(own, found) ?? whyLacking(goneBelow(own, found), awayBelow(own, found));
}

/** Refuses a result about earlier files that aren't there. */
export function refuseGone(own: StepHere, found: StepWorkflow, validation: string): void {
  const all = validationsFor(own.type, own.work, own.step).filter(({ id }) => id === validation);
  const why = whyUnseen(own, found, all);
  if (why !== '') throw new Refused(why);
}

const whyLacking = (gone: readonly string[], away: readonly string[]): string =>
  [...gone.map((path) => `Missing file ${path}`), ...new Set(away.map(whyAway))].join('\n');

/** Refuses to say anything about files that aren't there. */
export function refuseEmpty(own: StepHere): void {
  const { step, title, saved } = own;
  if ((step.files ?? step.supporting) === undefined)
    throw new Refused(`${title} of ${saved.text.name} has no files yet`);
  const why = whyLacking(goneOf(own), awayOf(own));
  if (why !== '') throw new Refused(why);
}
