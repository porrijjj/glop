/** What the stages and steps of an open record say, in words. */
import type { File } from '#calls/shapes/files.ts';
import type { Known } from '#page/data/record.ts';
import { stageIn, type Shown } from './facts.tsx';

export type Workflow = NonNullable<Known['workflow']>;
export type Step = Workflow['steps'][number];
export type Stage = Workflow['stages'][number];

export type Used = NonNullable<Step['uses']>[number];

/** The same stage of others, whose files stand for some of a step. */
export const standIns = (step: Step | undefined): Used[] => step?.uses?.filter(({ same }) => same) ?? [];

const isThere = ({ state }: File) => state !== 'missing';
/** The file that stands for a step in a stage that holds one. */
export const mainOf = (all: readonly File[]) => all.find(isThere) ?? all[0];

const and = (all: readonly string[]) =>
  all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all.join('');

/** Each part, followed by those inside it. */
function inOrder({ parts }: Workflow): Workflow['parts'] {
  const under = (part: Workflow['parts'][number]): Workflow['parts'] => [
    part,
    ...parts.filter(({ id, parent }) => parent === part.id && id !== part.id).flatMap(under),
  ];
  return parts.filter(({ parent }) => !parts.some(({ id }) => id === parent)).flatMap(under);
}

/** The step of the whole at a stage, and those of its parts in order. */
export function stepsAt(workflow: Workflow, stage: Stage) {
  const here = workflow.steps.filter((step) => step.stage === stage.id);
  const parts = inOrder(workflow).flatMap(({ id, name }) => {
    const step = here.find(({ part }) => part === id);
    return step ? [{ step, name }] : [];
  });
  return { whole: here.find(({ part }) => part === undefined), parts };
}

/** What other steps are called beside `from`. What both share goes without saying. */
function namesFrom(shown: Shown, { steps, stages, parts }: Workflow, from: Step, ids: readonly string[]): string[] {
  const used = steps.flatMap(({ uses = [] }) => uses);
  return ids.map((wanted) => {
    const theirs = used.find((one) => one.step === wanted);
    if (theirs) return theirs.name;
    const step = steps.find(({ id }) => id === wanted);
    const at = stages.find(({ id }) => id === step?.stage);
    if (wanted.includes('/')) return 'what it uses';
    if (!step || !at) return wanted.includes('.') ? 'a removed part' : 'a removed stage';
    const stage = stageIn(shown, at).name;
    const part = parts.find(({ id }) => id === step.part)?.name;
    if (part === undefined || from.part === step.part) return stage;
    return from.stage === step.stage ? part : `${part} (${stage})`;
  });
}

export const waitsFor = (shown: Shown, workflow: Workflow, from: Step) =>
  `Waiting for ${and(namesFrom(shown, workflow, from, from.waiting))} to finish.`;

/** What is different since it was done: its own files, those of earlier steps, or what the record says. Also when its own are the same. */
export function changedSince(shown: Shown, workflow: Workflow, from: Step): string | undefined {
  const { files = false } = from.since ?? {};
  const { steps = [], properties = [] } = from.since ?? from.same ?? {};
  const names = properties.map((id) => shown.byId.properties.get(String(id))?.name ?? String(id));
  const all = [...(files ? ['Files'] : []), ...new Set(namesFrom(shown, workflow, from, steps)), ...names];
  if (all.length === 0) return undefined;
  const since = 'since this stage was last set to Done';
  const says = all.length > 1 ? `Changed ${since}: ${all.join(', ')}.` : `${capital(all.join(''))} changed ${since}.`;
  return [
    says,
    ...(files ? [] : ['This stage’s own files have not changed.']),
    ...(from.since ? ['Review it again.'] : []),
  ].join(' ');
}

const capital = (words: string) => words.slice(0, 1).toUpperCase() + words.slice(1);

export const EDITED =
  'Files changed since this stage was set to In review. Restore them, or set it to In review again.';

export const notCounted = (why: readonly string[]) =>
  `This stage was set to Done, but that does not count: ${why.join('; ')}. It needs a review.`;

/** How a validation is decided. The tools of a manual one only help, so they go without saying. */
export function decidedBy({ method, tools }: Pick<Step['validations'][number], 'method' | 'tools'>): string {
  const names = and(tools.map(({ name }) => name));
  if (method === 'manual') return 'Manual';
  return method === 'automatic' ? `Automatic with ${names}` : `Assisted by ${names}`;
}

/** Everything one row still waits for, the whole last. A long list is cut short, and `all` has the rest. */
export function waitedFor(parts: readonly string[], withWhole: boolean) {
  const names = withWhole ? [...parts, 'Whole'] : parts;
  if (names.length <= 4) return { says: and(names) };
  return { says: `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`, all: and(names) };
}
