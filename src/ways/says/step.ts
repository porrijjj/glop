/** What a command says after it changed something about a step of an asset. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { leftOutText, recordText } from './changed.ts';
import { commandFor, few, shortOf } from './cut.ts';
import { nameOf, stepLines } from './steps.ts';
import { Words } from './words.ts';

type Shown = Given<(typeof calls.result)['gives']>;
type Step = NonNullable<Shown['asset']>['steps'][number];

/** What was done, and then where the step stands. */
export function told(
  { row, step: id, asset, names }: Pick<Shown, 'row' | 'step' | 'asset' | 'names'>,
  { project }: Around,
  says: (step?: Step) => string,
): string[] {
  const words = new Words(project, names);
  const step = asset?.steps.find((one) => one.id === id);
  if (!asset || !step) return [`${row.name}, ${id}: ${says()}`];
  return [`${row.name}, ${nameOf(step, asset, words)}: ${says(step)}`, ...stepLines(row.id, step, asset, words)];
}

/** On a task it is one of the facts about it, and on an asset it is about one step. */
export const assignText = (shown: Given<(typeof calls.assign)['gives']>, around: Around): string[] => {
  const { step, ...own } = shown;
  if (step === undefined) return recordText(shown, around);
  return told({ ...own, step }, around, (one) =>
    one?.assignee ? `assigned to ${new Words(around.project, own.names).who(one.assignee)}` : 'unassigned',
  );
};

export function liveText(shown: Given<(typeof calls.live)['gives']>, around: Around): string[] {
  const [first = '', ...others] = told(shown, around, (step) => {
    const names = step?.live.map(({ path }) => path) ?? [];
    return `${names.length > 0 ? `live files ${few(names, step ? commandFor(shown.row, step) : '')}` : 'no live files'}${shown.isNew ? '' : ' (unchanged)'}`;
  });
  return [first, ...leftOutText(shown), ...others];
}

export function handInText(shown: Given<(typeof calls.handIn)['gives']>, around: Around): string[] {
  const { isNew, left } = shown;
  const [first = '', ...others] = told(shown, around, (step) => {
    const revision = step?.revision === undefined ? '' : `, revision ${shortOf(step.revision)}`;
    return `${isNew ? 'handed in' : 'already handed in'}${revision}`;
  });
  const gone = left.length > 0 ? [`No longer handed in: ${left.join(', ')}`] : [];
  return [first, ...gone, ...leftOutText(shown), ...others];
}

export const resultText = (
  shown: Shown,
  around: Around,
  { validation, outcome }: { readonly validation: string; readonly outcome: string },
): string[] =>
  told(shown, around, (step) => {
    const name = step?.validations.find(({ id }) => id === validation)?.name ?? validation;
    return `${name}, ${outcome}${shown.isNew ? '' : ' (unchanged)'}`;
  });

export const reviewText = (shown: Shown, around: Around, { verdict }: { readonly verdict: string }): string[] =>
  told(shown, around, () => verdict);
