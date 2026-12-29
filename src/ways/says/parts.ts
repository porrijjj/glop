/** What a command says after it changed the parts of a record or the stages it goes through. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { told } from './step.ts';
import { stepLines } from './steps.ts';
import { Words } from './words.ts';

type Kept = Given<(typeof calls.unplan)['gives']>;
type Shown = Pick<Given<(typeof calls.setPart)['gives']>, 'row' | 'part' | 'isNew' | 'workflow' | 'names'>;

const keptText = ({ kept }: Pick<Kept, 'kept'>): string[] =>
  kept.length > 0
    ? [`Files and reviews stay saved in case you add this again: ${kept.map(({ name }) => name).join('; ')}`]
    : [];

/** What was done, and then where the steps of the part stand. */
function partText({ row, part, isNew, workflow, names }: Shown, { project }: Around, what: string): string[] {
  const words = new Words(project, names);
  const name = workflow?.parts.find(({ id }) => id === part)?.name ?? part;
  const steps = workflow?.steps.filter((step) => step.part === part) ?? [];
  return [
    `${row.name}, ${name}: ${isNew ? what : 'unchanged'}`,
    ...steps.flatMap((step) => (workflow ? stepLines(row.id, step, workflow, words) : [])),
  ];
}

export const addPartText = (shown: Shown, around: Around) => partText(shown, around, 'added');
export const setPartText = (shown: Shown & Pick<Kept, 'kept'>, around: Around) => [
  ...partText(shown, around, 'changed'),
  ...keptText(shown),
];
export const removePartText = (shown: Shown & Pick<Kept, 'kept'>, around: Around) => [
  ...partText(shown, around, 'removed'),
  ...keptText(shown),
];
export const planText = (shown: Given<(typeof calls.plan)['gives']>, around: Around): string[] =>
  told(shown, around, (step) => {
    const waits = step?.waiting ?? [];
    return `${shown.isNew ? 'planned' : 'unchanged'}${waits.length > 0 ? `, waiting for ${waits.join(', ')}` : ''}`;
  });
export const unplanText = (shown: Kept, _around: Around, { stage }: { readonly stage: string }): string[] => [
  `${shown.row.name}, ${stage}: ${shown.isNew ? 'removed from plan' : 'was not planned'}`,
  ...keptText(shown),
];
