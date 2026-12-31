/** What a command says after it changed the parts of a record or the stages it goes through. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { told } from './step.ts';
import { usedLines } from './step-names.ts';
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
type Planned = Given<(typeof calls.plan)['gives']>;

/** What the extension has to do with it, since nobody planned that. */
function wholeText({ row, step, waitsForWhole }: Planned): string[] {
  if (waitsForWhole === undefined) return [];
  const [part = '', stage = ''] = step.split('.');
  const command = `glopper plan ${row.id} ${stage} --part ${part} --after`;
  return waitsForWhole
    ? [
        `The extension makes every part wait for the whole here. To let this part start without waiting: ${command} none`,
      ]
    : [
        `This part does not wait for the whole here, even though the extension normally requires it. To wait again: ${command} STEP`,
      ];
}

export const planText = (
  shown: Planned,
  around: Around,
  { uses }: { readonly uses?: readonly string[] | undefined },
): string[] => {
  const [first = '', ...others] = told(shown, around, (step) => {
    const waits = step?.waiting ?? [];
    return `${shown.isNew ? 'planned' : 'unchanged'}${waits.length > 0 ? `, waiting for ${waits.join(', ')}` : ''}`;
  });
  const { workflow, names } = shown;
  const used = uses && workflow ? usedLines({ workflow, words: new Words(around.project, names) }) : [];
  return [first, ...wholeText(shown), ...others, ...used];
};
export const unplanText = (shown: Kept, _around: Around, { stage }: { readonly stage: string }): string[] => [
  `${shown.row.name}, ${stage}: ${shown.isNew ? 'removed from plan' : 'was not planned'}`,
  ...keptText(shown),
];
