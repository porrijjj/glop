import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { assetOf } from '#backend/calls/shown/asset.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { rowOf } from '#backend/calls/shown/row.ts';
import { savedAsset } from '#backend/calls/shown/saved.ts';
import type { Given } from '#calls/call.ts';
import type { result } from '#calls/steps.ts';

type Shown = Given<(typeof result)['gives']>;

/** An asset as it is once a change is saved. */
export const shownAsset =
  (id: string) =>
  (after: Now): Omit<Shown, 'step' | 'isNew'> => {
    const item = recordNamed(after.db, id);
    const record = after.items.record(item);
    const mentioned = new Mentioned(after);
    const own = savedAsset(after, record);
    return {
      version: after.version,
      row: rowOf(after, item, mentioned),
      ...(own && { asset: assetOf(after, own, record, mentioned) }),
      names: mentioned.all(),
    };
  };

/** The same with the step this was about. */
export const shownStep =
  (id: string, step: string, isNew: boolean) =>
  (after: Now): Shown => ({ ...shownAsset(id)(after), step, isNew });
