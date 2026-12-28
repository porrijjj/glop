/** What the steps of a record come to: where each stage stands, and the record as a whole. */
import { definitions } from './definitions.ts';
import type { WorkflowProgress, StepWorkflow } from './steps.ts';
import type { Unchosen } from './asked.ts';
import type { StagedWork, StagedType } from './shapes.ts';

const ORDER = definitions.workflow.map((row) => row.id);

/** The workflow progress of several steps together: the least of theirs. */
const least = (steps: readonly StepWorkflow[]): WorkflowProgress | undefined =>
  steps.map((step) => step.workflow).toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];

interface StageWorkflow {
  readonly id: string;
  /** None without a step, which only an optional stage can be. */
  readonly workflow: WorkflowProgress | undefined;
  readonly planned: number;
  readonly finished: number;
  /** Whether there is a file in it, or it is in review because something has to be chosen. */
  readonly started: boolean;
  readonly unchosen: readonly Unchosen[];
}

function stageWorkflow(id: string, steps: readonly StepWorkflow[]): StageWorkflow {
  return {
    id,
    workflow: least(steps),
    planned: steps.length,
    finished: steps.filter((one) => one.workflow === 'done').length,
    started: steps.some(
      ({ step, workflow }) => [...(step.files ?? []), ...(step.live ?? [])].length > 0 || workflow === 'in review',
    ),
    unchosen: steps.find((one) => one.unchosen.length > 0)?.unchosen ?? [],
  };
}

export interface StagedStatus {
  readonly status: string;
  /** The stage this status is about. */
  readonly stage: string;
  readonly stages: readonly StageWorkflow[];
}

/** A record nobody works on right now, between two steps, isn't one that nobody has started on. */
const between = (status: string, stages: readonly StageWorkflow[]) =>
  status === 'to do' && stages.some(({ started }) => started) ? 'in progress' : status;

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
  const now = least(rows);
  const about = stages.filter((stage) => stage.workflow === now);
  const status = definitions.workflow.find((row) => row.id === now)?.asset;
  const stage = now === 'done' ? about.at(-1) : about[0];
  if (status === undefined || !stage) throw new Error(`${work.id} has no step that stands anywhere`);
  return { status: between(status, stages), stage: stage.id, stages };
}
