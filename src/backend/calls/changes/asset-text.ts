/** What an asset says about itself. Everything else about it follows from its files and reviews. */
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { assetValues } from './asset-values.ts';
import { checkAsset, extensionFor } from './checked.ts';
import { idsIn, type Said } from './said.ts';

/** What only an epic or a task can say. */
const unfit = ({ requestedBy, mentions, branch, pullRequest }: Said) =>
  [
    [requestedBy, 'a requester'],
    [mentions, 'mentions'],
    [branch, 'a branch'],
    [pullRequest, 'a pull request'],
  ].find(([value]) => value !== undefined)?.[1];

/** The same with what somebody says about it now. */
export function assetWith(
  now: Before,
  here: ExtensionHere,
  text: formats.Asset,
  said: Said,
  id?: string,
): formats.Asset {
  const what = unfit(said);
  if (what !== undefined) throw new Refused(`${text.name} is an asset; only epics and tasks can have ${String(what)}`);
  const { rename, description, epics, properties } = said;
  return {
    ...text,
    ...(rename !== undefined && { name: rename }),
    ...(description !== undefined && { about: description }),
    ...(epics && { epics: idsIn(now, epics, 'epic') }),
    ...(properties && assetValues(now, here, text, properties, id)),
  };
}

export function setAsset(now: Before, saved: SavedAsset, said: Said, all: Change): void {
  const here = extensionFor(now, saved);
  all.edit(formats.asset, textOf('assets', saved.place), (before) => {
    const text = assetWith(now, here, before, said, saved.id);
    checkAsset(now, here, { ...saved, text }, saved);
    return text;
  });
}
