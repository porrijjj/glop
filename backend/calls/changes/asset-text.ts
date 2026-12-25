/** What an asset says about itself. Everything else about it follows from its files and reviews. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { Asset } from '#backend/files/formats.ts';
import { assetValues } from './asset-values.ts';
import { idsIn, type Said } from './task-text.ts';

/** What only an epic or a task can say. */
const unfit = ({ requestedBy, mentions, branch, pullRequest }: Said) =>
  [
    [requestedBy, 'somebody who asked for it'],
    [mentions, 'mentions'],
    [branch, 'a branch'],
    [pullRequest, 'a pull request'],
  ].find(([value]) => value !== undefined)?.[1];

/** The same with what somebody says about it now. */
export function assetWith(now: Now, here: ExtensionHere, text: Asset, said: Said): Asset {
  const what = unfit(said);
  if (what !== undefined) throw new Refused(`${text.name} is an asset, and only an epic or a task has ${String(what)}`);
  const { rename, description, epics, properties } = said;
  return {
    ...text,
    ...(rename !== undefined && { name: rename }),
    ...(description !== undefined && { about: description }),
    ...(epics && { epics: idsIn(now, epics, 'epic') }),
    ...(properties && assetValues(now, here, text, properties)),
  };
}
