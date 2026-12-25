/** What the steps of an asset come to: where each stage stands, and the asset as a whole. */
import { stagesOf } from './area.ts';
import { definitions } from './definitions.ts';
import type { Progress, StepStatus } from './steps.ts';
import type { Area, Asset } from './shapes.ts';
import type { Choice } from './tags.ts';

const ORDER = definitions.workflow.map((row) => row.id);

/** The status of several steps together: the least of theirs. */
const least = (steps: readonly StepStatus[]): Progress | undefined =>
  steps.map((step) => step.status).toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];

interface StageStatus {
  readonly id: string;
  /** None without a step, which only an optional stage can be. */
  readonly status: Progress | undefined;
  readonly planned: number;
  readonly finished: number;
  /** Whether there is a file in it, or it is in review because it needs a tag. */
  readonly started: boolean;
  readonly unchosen: readonly Choice[];
}

function stageStatus(id: string, steps: readonly StepStatus[]): StageStatus {
  return {
    id,
    status: least(steps),
    planned: steps.length,
    finished: steps.filter((one) => one.status === 'done').length,
    started: steps.some(
      ({ step, status }) => [...(step.files ?? []), ...(step.live ?? [])].length > 0 || status === 'in review',
    ),
    unchosen: steps.find((one) => one.unchosen.length > 0)?.unchosen ?? [],
  };
}

export interface AssetStatus {
  readonly status: string;
  /** The stage this status is about. */
  readonly stage: string;
  readonly stages: readonly StageStatus[];
}

/** Where an asset stands. Only somebody can say that one is canceled, so that isn't worked out here. */
export function assetStatus(area: Area, asset: Asset, steps: ReadonlyMap<string, StepStatus>): AssetStatus {
  const rows = [...steps.values()];
  const stages = stagesOf(area, asset.type).map(({ id }) =>
    stageStatus(
      id,
      rows.filter(({ step }) => step.stage === id),
    ),
  );
  const now = least(rows);
  const about = stages.filter((stage) => stage.status === now);
  const status = definitions.workflow.find((row) => row.id === now)?.asset;
  const stage = now === 'done' ? about.at(-1) : about[0];
  if (status === undefined || !stage) throw new Error(`${asset.id} has no step that stands anywhere`);
  return { status, stage: stage.id, stages };
}
