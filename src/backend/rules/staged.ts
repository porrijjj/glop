/** What the steps of a record come to: where each stage stands, and the record as a whole. */
import { definitions } from './definitions.ts';
import { STATUSES, type StatusOfStep, WITHOUT_REVIEW, type WorkflowProgress } from './progress.ts';
import { hasFiles, type StepWorkflow } from './step.ts';
import type { Unchosen } from './asked.ts';
import { withMissing } from './plan.ts';
import { knownBy, knownByUsed } from './says.ts';
import type { StagedWork, StagedType } from './shapes.ts';

const ORDER = definitions.workflow_progress.map((row) => row.id);

/** What somebody can set, in the order it goes through them. A stage without a review has fewer. */
export const statusesOf = (isReviewed: boolean): { readonly id: StatusOfStep; readonly name: string }[] =>
  STATUSES.filter((id) => isReviewed || WITHOUT_REVIEW.includes(id)).flatMap((id) => {
    const name = definitions.workflow_progress.find((row) => row.id === id)?.name;
    return name === undefined ? [] : [{ id, name }];
  });

/** The workflow progress of several steps together: the least of theirs. */
const least = (steps: readonly StepWorkflow[]): WorkflowProgress | undefined =>
  steps.map((step) => step.workflowProgress).toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];

interface StageWorkflow {
  readonly id: string;
  /** None without a step, which only an optional stage can be. */
  readonly workflowProgress: WorkflowProgress | undefined;
  readonly planned: number;
  readonly finished: number;
  /** Whether there is something to see in it: a file, or what has to be chosen now. */
  readonly started: boolean;
  readonly unchosen: readonly Unchosen[];
}

function stageWorkflow(id: string, steps: readonly StepWorkflow[]): StageWorkflow {
  return {
    id,
    workflowProgress: least(steps),
    planned: steps.length,
    finished: steps.filter((one) => one.workflowProgress === 'done').length,
    started: steps.some(
      (one) =>
        hasFiles(one.step) ||
        one.step.uses !== undefined ||
        (one.workflowProgress !== 'waiting' && one.unchosen.length > 0),
    ),
    unchosen: steps.find((one) => one.unchosen.length > 0)?.unchosen ?? [],
  };
}

export interface StagedStatus {
  readonly status: string;
  /** The stage this status is about. */
  readonly stage: string;
  readonly stages: readonly StageWorkflow[];
  /** The IDs of those that count for it. */
  readonly counted: readonly string[];
}

/** Whether somebody has started on it. Files alone don't say that. */
const isStarted = ({ step }: StepWorkflow) => step.status !== undefined && step.status.to !== 'to do';

/** A record nobody works on right now, between two steps, isn't one that nobody has started on. */
const between = (status: string, steps: readonly StepWorkflow[]) =>
  status === 'to do' && steps.some(isStarted) ? 'in progress' : status;

/**
 * Whether its type got all of these stages only after everything it has was finished. Nothing is saved here when a step of other
 * work was what finished it, so then each Done says which stages there were.
 */
function areSince(missing: readonly string[], { had, steps }: StagedWork): boolean {
  const byUsed = steps.flatMap(knownByUsed);
  const known = had ? byUsed.map((one) => one ?? []) : steps.flatMap(knownBy);
  const isFinished = had !== undefined || byUsed.length > 0;
  return isFinished && known.every((one) => one !== undefined && !missing.some((stage) => one.includes(stage)));
}

/**
 * The stages that count for where a record stands. Once it was finished, one that its type got since changes nothing about
 * that, as long as all it had then is still there and done, with the same files. One that it has by its own choice always counts.
 */
export function countedStages(
  type: StagedType,
  work: StagedWork,
  steps: ReadonlyMap<string, StepWorkflow> | undefined,
): string[] {
  const { had } = work;
  const all = stagesIn(withMissing(type, work));
  if (!steps) return all;
  const own = [...new Set([...(had?.stages ?? []), ...stagesIn(work)])];
  // Git can bring in other files that whoever finished it never saw
  const isSame = Object.entries(had?.files ?? {}).every(
    ([key, files]) => (steps.get(key)?.given.files ?? files) === files,
  );
  const missing = all.filter((stage) => !own.includes(stage));
  return isSame && areDone(own, steps) && areSince(missing, work) ? own : all;
}

const stagesIn = ({ steps }: StagedWork) => [...new Set(steps.map(({ stage }) => stage))];

/** Whether each of these stages has steps, and all of them are done. */
export function areDone(stages: readonly string[], steps: ReadonlyMap<string, StepWorkflow>): boolean {
  const rows = Map.groupBy(steps.values(), ({ step }) => step.stage);
  return stages.every(
    (stage) => rows.get(stage)?.every(({ workflowProgress }) => workflowProgress === 'done') === true,
  );
}

/** Where a record stands. Only somebody can say that one is canceled, so that isn't worked out here. */
export function stagedStatus(
  type: StagedType,
  work: StagedWork,
  steps: ReadonlyMap<string, StepWorkflow>,
): StagedStatus {
  const rows = [...steps.values()];
  const stages = type.stages.map(({ id }) =>
    stageWorkflow(
      id,
      rows.filter(({ step }) => step.stage === id),
    ),
  );
  const counted = countedStages(type, work, steps);
  const now = least(rows.filter(({ step }) => counted.includes(step.stage)));
  const about = stages.filter((stage) => stage.workflowProgress === now);
  const status = definitions.workflow_progress.find((row) => row.id === now)?.status;
  const stage = now === 'done' ? about.at(-1) : about[0];
  if (status === undefined || !stage) throw new Error(`${work.id} has no step that stands anywhere`);
  return { status: between(status, rows), stage: stage.id, stages, counted };
}
