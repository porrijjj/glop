import { recordNamed } from '#backend/cache/named.ts';
import type { show as definition } from '#calls/show.ts';
import type { Answers } from './does.ts';
import { assetOf } from './shown/asset.ts';
import { Mentioned } from './shown/names.ts';
import { askedOf } from './shown/one-step.ts';
import { ownFiles } from './shown/own-files.ts';
import { rowOf } from './shown/row.ts';
import { placeOf, savedAsset } from './shown/saved.ts';
import { sectionsOf } from './shown/sections.ts';

export const show: Answers<typeof definition> = (now, { name, stage, part, fresh = false }) => {
  const item = recordNamed(now.db, name);
  const found = now.items.record(item);
  const { refused, row } = found;
  const mentioned = new Mentioned(now);
  const files = ownFiles(now, found);
  const own = savedAsset(now, found);
  const place = placeOf(now, found);
  const asset = own && assetOf(now, own, found, mentioned, fresh);
  return {
    version: now.version,
    row: rowOf(now, item, mentioned),
    ...(row.about !== undefined && { about: row.about }),
    ...(place !== undefined && { path: place }),
    sections: sectionsOf(now, found),
    problems: [...refused, ...(row.problems ?? []).map(now.say)],
    ...(files.length > 0 && { files }),
    ...askedOf(now, { record: found, own, asset, mentioned }, { stage, part, fresh }),
    names: mentioned.all(),
  };
};
