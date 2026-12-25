import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { assetOf } from '#backend/calls/shown/asset.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { rowOf } from '#backend/calls/shown/row.ts';
import { savedAsset } from '#backend/calls/shown/saved.ts';
import type { Given } from '#calls/call.ts';
import type { result } from '#calls/steps.ts';

type Shown = Given<(typeof result)['gives']>;

/** A step with its asset as they are once a change is saved. */
export const shownStep =
  (id: string, step: string, isNew: boolean) =>
  (after: Now): Shown => {
    const item = recordNamed(after.db, id);
    const record = after.items.record(item);
    const mentioned = new Mentioned(after);
    const own = savedAsset(after, record);
    return {
      version: after.version,
      row: rowOf(after, item, mentioned),
      step,
      isNew,
      ...(own && { asset: assetOf(after, own, record, mentioned) }),
      names: mentioned.all(),
    };
  };
