/** Asks where an asset and its steps stand, and says it in the words of the answer sheet. */
import { assetStatus } from '#backend/rules/asset.ts';
import type { Formats } from '#backend/rules/formats.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';
import { workflowOf } from '#backend/rules/steps.ts';
import { besideArea, projectTagProblems, tagsByGroup } from '#backend/rules/tags.ts';
import { typeFor } from './old-areas.ts';
import { withOldRevisions } from './old-revisions.ts';
import { withTypes } from './old-types.ts';
import { filled, stepAnswer } from './step.ts';

export interface AssetQuestion {
  readonly area: Area;
  readonly tags: Formats['tags'] | null;
  readonly asset: Asset;
  readonly team?: Formats['team'] | null;
}

export function askAsset({ area, tags, asset: before, team }: AssetQuestion) {
  const users = team?.team ?? [];
  const type = typeFor(area, before);
  const { asset, revisions } = withOldRevisions(type, { ...before, steps: withTypes(before.steps, users) });
  const steps = workflowOf(type, asset, users);
  const own = tags ? besideArea(area, tags).own : undefined;
  const { status, stage, stages } = assetStatus(type, asset, steps);
  return {
    status,
    stage,
    stages: stages.map(({ workflow, unchosen, ...rest }) =>
      Object.assign(
        rest,
        workflow ? { status: workflow } : { optional: true },
        filled({ unchosen: unchosen.map((one) => one.group.id) }),
      ),
    ),
    steps: Object.fromEntries(
      Array.from(steps, ([key, found]) => [key, { ...stepAnswer(type, asset, found), revision: revisions.get(key) }]),
    ),
    tags: tagsByGroup(area, asset, own),
    problems: own ? projectTagProblems(own, asset) : [],
  };
}
