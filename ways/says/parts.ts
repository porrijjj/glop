/** What a command says after it changed the parts of an asset or the stages it goes through. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { told } from './step.ts';
import { stepLines } from './steps.ts';
import { Words } from './words.ts';

type Kept = Given<(typeof calls.unplan)['gives']>;
type Shown = Pick<Given<(typeof calls.setPart)['gives']>, 'row' | 'part' | 'isNew' | 'asset' | 'names'>;

const keptText = ({ kept }: Pick<Kept, 'kept'>): string[] =>
  kept.length > 0
    ? [`Saved, and there again once it is back: what was handed in for ${kept.map(({ name }) => name).join('; ')}`]
    : [];

/** What was done, and then where the steps of the part stand. */
function partText({ row, part, isNew, asset, names }: Shown, { project }: Around, what: string): string[] {
  const words = new Words(project, names);
  const name = asset?.parts.find(({ id }) => id === part)?.name ?? part;
  const steps = asset?.steps.filter((step) => step.part === part) ?? [];
  return [
    `${row.name}, ${name}: ${isNew ? what : 'as it was already'}`,
    ...steps.flatMap((step) => (asset ? stepLines(row.id, step, asset, words) : [])),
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
    return `${shown.isNew ? 'planned' : 'as it was already'}${waits.length > 0 ? `, waits for ${waits.join(', ')}` : ''}`;
  });
export const unplanText = (shown: Kept, _around: Around, { stage }: { readonly stage: string }): string[] => [
  `${shown.row.name}, ${stage}: ${shown.isNew ? 'taken out' : 'not planned anyway'}`,
  ...keptText(shown),
];
