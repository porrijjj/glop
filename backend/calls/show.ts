import { recordNamed } from '#backend/cache/named.ts';
import type { show as definition } from '#calls/show.ts';
import type { Answers } from './does.ts';
import { onlyStep, stepAsked } from './shown/asked-step.ts';
import { assetOf } from './shown/asset.ts';
import { Mentioned } from './shown/names.ts';
import { ownFiles } from './shown/own-files.ts';
import { rowOf } from './shown/row.ts';
import { placeOf, savedAsset } from './shown/saved.ts';
import { sectionsOf } from './shown/sections.ts';

export const show: Answers<typeof definition> = (now, { name, stage, part, fresh = false }) => {
  const item = recordNamed(now.db, name);
  const found = now.items.record(item);
  const { id, refused, row } = found;
  const mentioned = new Mentioned(now);
  const files = ownFiles(now, found);
  const own = savedAsset(now, found);
  const place = placeOf(now, found);
  const step = stepAsked(now, own, found, { stage, part });
  const asset = own && assetOf(now, own, found, mentioned, fresh);
  return {
    version: now.version,
    row: rowOf(now, item, mentioned),
    ...(row.about !== undefined && { about: row.about }),
    ...(place !== undefined && { path: place }),
    sections: sectionsOf(now, id),
    problems: [...refused, ...(row.problems ?? [])],
    ...(files.length > 0 && { files }),
    ...(asset && { asset: step === undefined ? asset : onlyStep(asset, step) }),
    ...(step !== undefined && { step }),
    names: mentioned.all(),
  };
};
