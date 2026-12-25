/** Everything about an asset that isn't about every record. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { approvedBefore } from '#backend/rules/before.ts';
import { AssetFiles } from './asset-files.ts';
import type { Mentioned } from './names.ts';
import { Reports } from './reports.ts';
import { jsonOf } from './results.ts';
import type { AssetHere } from './saved.ts';
import { stagesOf, type Asset } from './stages.ts';
import { stepOf } from './step.ts';

export function assetOf(now: Now, own: AssetHere, record: StoredRecord, mentioned: Mentioned): Asset {
  const { here, asset, steps } = own;
  const { ids } = now.setup.collections;
  const stageId = (stage: string) => ids.choice(here.area.id, 'stage', stage);
  const all = new AssetFiles(now, own, mentioned.add);
  const reports = new Reports(own, { now, files: all.all, validations: here.area.validations, mentioned });
  const before = approvedBefore(here.area, asset, steps);
  const shown = Array.from(steps, (one) =>
    stepOf(own, one, stageId(one[1].step.stage), before.get(one[0]) ?? [], all.of(...one), reports),
  );
  const { canceled } = asset;
  return {
    ...(canceled && { canceled: { ...canceled, who: reports.who(canceled.who) } }),
    ...stagesOf(now, own, record.row, shown),
    parts: (asset.parts ?? []).map(({ id, name, parent }) =>
      Object.assign({ id, name }, parent !== undefined && { parent }),
    ),
    ...(asset.data && { data: jsonOf(asset.data) }),
  };
}
