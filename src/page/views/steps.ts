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

type Changed = NonNullable<Step['edited']>['changed'];

const baseOf = (path: string) => path.split('/').at(-1) ?? path;

/** The files that are others now. Where two have one name, only their paths tell them apart. */
function filesNamed({ files, supporting }: Step, changed: Changed): string[] {
  const known = new Map([...files, ...supporting].map(({ path, name }) => [path, name]));
  const names = changed.map(({ path }) => known.get(path) ?? baseOf(path));
  const all = changed.map(({ path, became }, i) => {
    const name = names[i] ?? path;
    const own = names.indexOf(name) === names.lastIndexOf(name) ? name : path;
    return became === 'changed' ? own : `${own} (${became})`;
  });
  if (all.length === 0) return ['Files'];
  return all.length > 4 ? [...all.slice(0, 3), `${all.length - 3} more files`] : all;
}

/** One alone begins the sentence, unless there is more to say about it than that it changed. */
const changes = (all: readonly string[], since: string) =>
  all.length !== 1 || all.join('').endsWith(')')
    ? `Changed ${since}: ${all.join(', ')}.`
    : `${all.join('')} changed ${since}.`;

/** What is different since it was done: its own files, those of earlier steps, or what the record says. Also when its own are the same. */
export function changedSince(shown: Shown, workflow: Workflow, from: Step): string | undefined {
  const { files = false } = from.since ?? {};
  const { steps = [], properties = [] } = from.since ?? from.same ?? {};
  const names = properties.map((id) => shown.byId.properties.get(String(id))?.name ?? String(id));
  const own = files ? filesNamed(from, from.since?.changed ?? []) : [];
  const others = [...new Set(namesFrom(shown, workflow, from, steps)), ...names];
  const all = [...own, ...(own.length + others.length > 1 ? others : others.map(capital))];
  if (all.length === 0) return undefined;
  return [
    changes(all, 'since this stage was last set to Done'),
    ...(files ? [] : ['This stage’s own files have not changed.']),
    ...(from.since ? ['Review again.'] : []),
  ].join(' ');
}

const capital = (words: string) => words.slice(0, 1).toUpperCase() + words.slice(1);

export const editedSince = (step: Step, { changed }: NonNullable<Step['edited']>) =>
  `${changes(filesNamed(step, changed), 'since this stage was set to In review')} Restore ${changed.length === 1 ? 'it' : 'them'}, or set this stage to In review again.`;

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
