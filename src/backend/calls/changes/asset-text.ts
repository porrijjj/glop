/** What an asset says about itself. Everything else about it follows from its files and reviews. */
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type * as formats from '#backend/files/formats.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { assetValues } from './asset-values.ts';
import type { Said } from './said.ts';
import type { Sets } from './values-text.ts';

/** The same with what somebody says about it now, and what happens to it with that. */
export function assetWith(
  now: Before,
  here: ExtensionHere,
  { text, events }: Pick<SavedAsset, 'text' | 'events'>,
  said: Said,
  id?: string,
): { readonly text: formats.Asset; readonly sets: Sets } {
  const { rename, description, mentions, properties } = said;
  if (mentions) throw new Refused(`${text.name} is an asset; only epics and tasks can have mentions`);
  const values = properties && assetValues(now, here, { text, events }, properties, id);
  return {
    text: {
      ...text,
      ...(rename !== undefined && { name: rename }),
      ...(description !== undefined && { about: description }),
      ...values?.says,
    },
    sets: values?.sets ?? [],
  };
}
