/** Everything about an asset that isn't about every record. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';
import { AssetFiles, type StepFiles } from './asset-files.ts';
import type { Mentioned } from './names.ts';
import { Reports } from './reports.ts';
import { jsonOf } from './results.ts';
import type { AssetHere } from './saved.ts';
import { stepOf } from './step.ts';

type Shown = NonNullable<Given<(typeof show)['gives']>['asset']>;

/** The furthest stage of the whole asset with something to see. */
function furthest({ stages, steps }: AssetHere, files: ReadonlyMap<string, StepFiles>): string | undefined {
  const isSeen = (key: string) =>
    [...(files.get(key)?.files ?? []), ...(files.get(key)?.live ?? [])].some(({ state }) => state !== 'missing');
  const seen = new Set(
    Array.from(steps)
      .filter(([key, { step }]) => step.part === undefined && isSeen(key))
      .map(([, { step }]) => step.stage),
  );
  return stages.findLast(({ id }) => seen.has(id))?.id;
}

export function assetOf(now: Now, own: AssetHere, record: StoredRecord, mentioned: Mentioned): Shown {
  const { here, asset, steps, stages } = own;
  const { ids } = now.setup.collections;
  const area = here.area.id;
  const stageId = (stage: string) => ids.choice(area, 'stage', stage);
  const all = new AssetFiles(now, own, mentioned.add);
  const files = new Map(Array.from(steps, ([key, found]) => [key, all.of(key, found)]));
  const reports = new Reports(own, { now, files: all.all, validations: here.area.validations, mentioned });
  const opens = furthest(own, files);
  const { canceled } = asset;
  return {
    ...(canceled && { canceled: { ...canceled, who: reports.who(canceled.who) } }),
    ...(opens !== undefined && { opens: stageId(opens) }),
    stages: (record.row.stages ?? []).map((stage, i) => {
      const { started = false, unchosen = [] } = stages[i] ?? {};
      const groups = unchosen.map(({ group, tags }) => ({
        group: ids.property(area, group.id),
        tags: tags.map(({ id }) => ids.choice(area, group.id, id)),
      }));
      const several = here.area.stages.find((one) => one.id === stages[i]?.id)?.holds === 'several';
      return Object.assign({ started }, stage, several && { several }, groups.length > 0 && { unchosen: groups });
    }),
    parts: (asset.parts ?? []).map(({ id, name, parent }) =>
      Object.assign({ id, name }, parent !== undefined && { parent }),
    ),
    steps: Array.from(steps, (one) =>
      stepOf(
        own,
        one,
        stageId(one[1].step.stage),
        files.get(one[0]) ?? { live: [], files: [], attachments: [] },
        reports,
      ),
    ),
    ...(asset.data && { data: jsonOf(asset.data) }),
  };
}
