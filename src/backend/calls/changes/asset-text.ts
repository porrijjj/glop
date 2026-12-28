/** What an asset says about itself. Everything else about it follows from its files and reviews. */
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type * as formats from '#backend/files/formats.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { assetValues } from './asset-values.ts';
import { idsIn, type Said } from './said.ts';
import type { Sets } from './values-text.ts';

/** What only an epic or a task can say. */
const unfit = ({ requestedBy, mentions, branch, pullRequest }: Said) =>
  [
    [requestedBy, 'a requester'],
    [mentions, 'mentions'],
    [branch, 'a branch'],
    [pullRequest, 'a pull request'],
  ].find(([value]) => value !== undefined)?.[1];

/** The same with what somebody says about it now, and what happens to it with that. */
export function assetWith(
  now: Before,
  here: ExtensionHere,
  { text, events }: Pick<SavedAsset, 'text' | 'events'>,
  said: Said,
  id?: string,
): { readonly text: formats.Asset; readonly sets: Sets } {
  const what = unfit(said);
  if (what !== undefined) throw new Refused(`${text.name} is an asset; only epics and tasks can have ${String(what)}`);
  const { rename, description, epics, properties } = said;
  const values = properties && assetValues(now, here, { text, events }, properties, id);
  return {
    text: {
      ...text,
      ...(rename !== undefined && { name: rename }),
      ...(description !== undefined && { about: description }),
      ...(epics && { epics: idsIn(now, epics, 'epic') }),
      ...values?.says,
    },
    sets: values?.sets ?? [],
  };
}
