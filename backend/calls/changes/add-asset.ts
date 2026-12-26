import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { homeFor } from '#backend/files/home.ts';
import { assetWith } from './asset-text.ts';
import { assetTypeCalled, stepsFor } from './asset-type.ts';
import { checkAsset } from './checked.ts';
import { signedIfKnown } from './signed.ts';

type Takes = Omit<TakesOf<'add'>, 'type'>;

/** Gives its ID. */
export function addAsset(now: Before, takes: Takes, all: Change): string {
  const { name, assetType, area, folder: called, status, assignee, assets } = takes;
  if ((status ?? assignee ?? assets) !== undefined)
    throw new Refused('An asset cannot have an assignee or hold other assets, and its status follows from its files');
  if (assetType === undefined) throw new Refused(`Choose an asset type for ${name}`, 'assetType');
  if (called === undefined) throw new Refused(`Set the folder for ${name}'s files`, 'folder');
  const kind = assetTypeCalled(now, assetType, area);
  const folder = homeFor(all.root, called, (asset) => now.items.deleted(asset) !== undefined);
  const text = assetWith(
    now,
    kind.here,
    {
      type: kind.type.id,
      name,
      about: null,
      epics: [],
      tags: [],
      project_tags: [],
      properties: {},
      steps: stepsFor(kind.type),
      data: null,
      fork: null,
    },
    takes,
  );
  const { id, place } = all.record('assets', text, { what: 'created', ...signedIfKnown(now, takes) }, takes.id);
  checkAsset(now, kind.here, { kind: 'assets', id, place, text, parts: new Map(), events: [], folder });
  all.own(folder, id);
  return id;
}
