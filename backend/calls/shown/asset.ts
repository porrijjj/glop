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

/** Without what the maker and others say about the files. How far each step is stays. */
function withoutOpinions(own: AssetHere): AssetHere {
  const steps = Array.from(own.steps, ([key, found]) => {
    const { report: _, note: __, ...step } = found.step;
    return [key, { ...found, step, reopened: [] }] as const;
  });
  return { ...own, steps: new Map(steps), earlier: [] };
}

/** `isFresh` is for somebody who should look at the files before they read what others think. */
export function assetOf(now: Now, all: AssetHere, record: StoredRecord, mentioned: Mentioned, isFresh = false): Asset {
  const own = isFresh ? withoutOpinions(all) : all;
  const { here, type, asset, steps } = own;
  const { ids } = now.setup.collections;
  const stageId = (stage: string) => ids.choice(here.extension.id, 'stage', stage);
  const files = new AssetFiles(now, own, mentioned.add);
  const reports = new Reports(own, { now, files: files.all, validations: here.extension.validations, mentioned });
  const before = approvedBefore(type, asset, steps);
  const shown = Array.from(steps, (one) => {
    const [key, { step }] = one;
    const about = { stage: stageId(step.stage), before: before.get(key) ?? [], isFresh };
    return stepOf(own, one, about, files.of(...one), reports);
  });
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
