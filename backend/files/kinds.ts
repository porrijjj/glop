/** How each kind of record is saved. `places.ts` says where. */
import { assetEvent, taskEvent, type SavedAssetEvent, type SavedTaskEvent } from './events.ts';
import * as formats from './formats.ts';
import type { Format } from './json.ts';
import type { Kind } from './places.ts';

/** What its text says, and what can happen to it. */
export interface Says {
  readonly tasks: { readonly text: formats.Task; readonly event: SavedTaskEvent };
  readonly assets: { readonly text: formats.Asset; readonly event: SavedAssetEvent };
}
export type AnyEvent = Says[Kind]['event'];

type Formats = {
  readonly [One in Kind]: { readonly format: Format<Says[One]['text']>; readonly event: Format<Says[One]['event']> };
};
export const kinds: Formats = {
  tasks: { format: formats.task, event: taskEvent },
  assets: { format: formats.asset, event: assetEvent },
};
