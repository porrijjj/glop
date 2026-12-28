/** What the stages and steps of an open record say, in words. */
import type { File } from '#calls/shapes/files.ts';
import type { Known } from '#page/data/record.ts';
import { stageIn, type Shown } from './facts.tsx';

export type Workflow = NonNullable<Known['workflow']>;
export type Step = Workflow['steps'][number];
export type Stage = Workflow['stages'][number];

export const madeFor = ({ live, files }: Step): readonly File[] => [...live, ...files];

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
  return ids.map((wanted) => {
    const step = steps.find(({ id }) => id === wanted);
    const at = stages.find(({ id }) => id === step?.stage);
    if (!step || !at) return wanted;
    const stage = stageIn(shown, at).name;
    const part = parts.find(({ id }) => id === step.part)?.name;
    if (part === undefined || from.part === step.part) return stage;
    return from.stage === step.stage ? part : `${part} (${stage})`;
  });
}

export const waitsFor = (shown: Shown, workflow: Workflow, from: Step) =>
  `Waiting for ${and(namesFrom(shown, workflow, from, from.waiting))} to finish.`;

/** Why what was found no longer counts: its own files, those of steps it is built on, or the plan. */
export function changedSince(shown: Shown, workflow: Workflow, from: Step): string | undefined {
  const files = from.newer.includes(from.id) ? ['Files'] : namesFrom(shown, workflow, from, from.newer);
  const [first, ...others] = [...files, ...(from.replanned ? [files.length > 0 ? 'the plan' : 'The plan'] : [])];
  if (first === undefined) return undefined;
  const isReported = from.review !== undefined || from.validations.some(({ results }) => results.length > 0);
  const [then, next] = isReported ? ['this report', 'Review again.'] : ['this step was moved to Done', 'Review it.'];
  return others.length > 0
    ? `Changed after ${then}: ${[first, ...others].join(', ')}. ${next}`
    : `${first} changed after ${then}. ${next}`;
}

/** What an approved step still needs, which is all that anybody has to do for it. */
export function backInReview({ validations }: Step, { why, validations: again }: NonNullable<Step['reopened']>) {
  const names = validations.filter(({ id }) => again.includes(id)).map(({ name }) => name);
  const isSeveral = names.length > 1;
  if (why === 'no result')
    return `Back in review: ${and(names)} ${isSeveral ? 'are now required and have no results' : 'is now required and has no result'} yet.`;
  return `Back in review: only the new ${isSeveral ? 'results' : 'result'} for ${and(names)} ${isSeveral ? 'need' : 'needs'} review.`;
}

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
