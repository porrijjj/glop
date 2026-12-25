/** Where an asset and its steps stand by the new files. */
import { currentAsset } from '#backend/files/current.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { assetStatus } from '#backend/rules/asset.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { workflowOf } from '#backend/rules/steps.ts';
import type { User } from '#backend/rules/team.ts';
import type { Said } from './sample.ts';

export function standing(area: Area, saved: SavedAsset, team: readonly User[]): Pick<Said, 'status' | 'steps'> {
  const { asset } = currentAsset(area, saved);
  try {
    const steps = workflowOf(area, asset, team);
    const { status } = assetStatus(area, asset, steps);
    return {
      status: asset.canceled ? 'canceled' : status,
      steps: Object.fromEntries(Array.from(steps, ([key, step]) => [key, step.workflow])),
    };
  } catch (error) {
    if (error instanceof Invalid) return { status: asset.canceled ? 'canceled' : 'invalid', steps: {} };
    throw error;
  }
}
