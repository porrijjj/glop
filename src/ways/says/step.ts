/** What a command says after it changed something about a step of a record. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { leftOutText, recordText } from './changed.ts';
import { shortOf } from './cut.ts';
import { nameOf } from './step-names.ts';
import { stepLines } from './steps.ts';
import { count, inside, sizeOf, Words } from './words.ts';

type Shown = Given<(typeof calls.result)['gives']>;
type Step = NonNullable<Shown['workflow']>['steps'][number];

/** What was done, and then where the step stands. */
export function told(
  { row, step: id, workflow, names }: Pick<Shown, 'row' | 'step' | 'workflow' | 'names'>,
  { project }: Around,
  says: (step?: Step) => string,
): string[] {
  const words = new Words(project, names);
  const step = workflow?.steps.find((one) => one.id === id);
  if (!workflow || !step) return [`${row.name}, ${id}: ${says()}`];
  return [`${row.name}, ${nameOf(step, workflow, words)}: ${says(step)}`, ...stepLines(row.id, step, workflow, words)];
}

/** On work without stages it is one of the facts about it, and on work with stages it is about one step. */
export const assignText = (shown: Given<(typeof calls.assign)['gives']>, around: Around): string[] => {
  const { step, ...own } = shown;
  if (step === undefined) return recordText(shown, around);
  return told({ ...own, step }, around, (one) =>
    one?.assignee ? `assigned to ${new Words(around.project, own.names).who(one.assignee)}` : 'unassigned',
  );
};

export const moveText = (shown: Given<(typeof calls.move)['gives']>, around: Around): string[] => {
  const { step, ...own } = shown;
  if (step === undefined) return recordText(shown, around);
  const words = new Words(around.project, own.names);
  return told({ ...own, step }, around, (one) =>
    one ? `moved to ${words.workflowProgress(one.workflowProgress)}` : 'moved',
  );
};

/** What to do instead of changing finished work without a word. */
const AGAIN = 'This stage was Done. For a new version, set it to In progress';

export function attachText(shown: Given<(typeof calls.attach)['gives']>, around: Around): string[] {
  const { isNew, removed, brought, lacking, links, folders, outside } = shown;
  const [first = '', ...others] = told(shown, around, (step) => {
    const revision = step?.revision === undefined ? '' : `, revision ${shortOf(step.revision)}`;
    return `${isNew ? 'attached' : 'already attached'}${revision}`;
  });
  const now = shown.workflow?.steps.find(({ id }) => id === shown.step)?.workflowProgress;
  const isChanged = isNew && now === 'changed';
  const gone = removed.length > 0 ? [`No longer attached: ${removed.join(', ')}`] : [];
  const also = brought.length > 0 ? [`Also attached (needed): ${brought.join(', ')}`] : [];
  const whole = folders.map(
    ({ folder, files, bytes }) => `From ${folder}: ${count(files, 'file')}, ${sizeOf(bytes)}, opens with index.html`,
  );
  const there = outside.map(
    ({ name, folder }) => `${name}: is ${folder} on this computer. Its files stay there and are not copied`,
  );
  const saved = links.map(({ from, to }) => `Saved ${from} as ${to}, which always leads to the same content`);
  return [
    first,
    ...saved,
    ...there,
    ...whole,
    ...also,
    ...lacking,
    ...gone,
    ...leftOutText(shown),
    ...(isChanged ? [AGAIN] : []),
    ...others,
  ];
}

export const detachText = (shown: Given<(typeof calls.detach)['gives']>, around: Around): string[] =>
  told(shown, around, () => (shown.removed.length > 0 ? `detached ${shown.removed.join(', ')}` : 'already detached'));

export const resultText = (
  shown: Shown,
  around: Around,
  { validation, outcome }: { readonly validation: string; readonly outcome: string },
): string[] =>
  told(shown, around, (step) => {
    const name = step?.validations.find(({ id }) => id === validation)?.name ?? validation;
    return `${name}, ${outcome}${shown.isNew ? '' : ' (unchanged)'}`;
  });

/** What each tool found, or why that is no result, and then where the step stands. */
export function validateText(
  shown: Shown,
  around: Around,
  ran: readonly {
    readonly name: string;
    readonly results: readonly {
      readonly file?: string | undefined;
      readonly outcome: string;
      readonly finding: string;
    }[];
    readonly why?: string;
    readonly left: readonly string[];
  }[],
): string[] {
  const lines = ran.flatMap(({ name, results, why, left }) => [
    ...(why === undefined ? [] : [`${name}: no result`, ...inside(why)]),
    ...results.flatMap(({ file, outcome, finding }) => {
      const [line = '', ...more] = finding.split('\n');
      return [
        `${name}, ${outcome}${file === undefined ? '' : ` (${file})`}: ${line}`,
        ...more.flatMap((one) => inside(one)),
      ];
    }),
    ...(left.length > 0 ? [`${name}: no result for ${left.join(', ')}`] : []),
  ]);
  const isSaved = ran.some(({ results }) => results.length > 0);
  const said =
    ran.length === 0 ? 'every automatic validation already has a result' : isSaved ? 'validated' : 'not validated';
  const [first = '', ...others] = told(shown, around, () => said);
  return [first, ...lines, ...others];
}
