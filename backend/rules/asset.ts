/** What the steps of an asset come to: where each stage stands, and the asset as a whole. */
import { stagesOf } from './area.ts';
import { definitions } from './definitions.ts';
import type { WorkflowProgress, StepWorkflow } from './steps.ts';
import type { Area, Asset } from './shapes.ts';
import type { GroupWithTags } from './tags.ts';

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
  /** Whether there is a file in it, or it is in review because it needs a tag. */
  readonly started: boolean;
  readonly unchosen: readonly GroupWithTags[];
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

export interface AssetStatus {
  readonly status: string;
  /** The stage this status is about. */
  readonly stage: string;
  readonly stages: readonly StageWorkflow[];
}

/** Where an asset stands. Only somebody can say that one is canceled, so that isn't worked out here. */
export function assetStatus(area: Area, asset: Asset, steps: ReadonlyMap<string, StepWorkflow>): AssetStatus {
  const rows = [...steps.values()];
  const stages = stagesOf(area, asset.type).map(({ id }) =>
    stageWorkflow(
      id,
      rows.filter(({ step }) => step.stage === id),
    ),
  );
  const now = least(rows);
  const about = stages.filter((stage) => stage.workflow === now);
  const status = definitions.workflow.find((row) => row.id === now)?.asset;
  const stage = now === 'done' ? about.at(-1) : about[0];
  if (status === undefined || !stage) throw new Error(`${asset.id} has no step that stands anywhere`);
  return { status, stage: stage.id, stages };
}
