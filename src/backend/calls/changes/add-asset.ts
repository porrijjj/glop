import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { homeFor } from '#backend/files/home.ts';
import { assetWith } from './asset-text.ts';
import { assetTypeCalled, stepsFor } from './asset-type.ts';
import { checkAsset } from './checked.ts';
import { refuseWithout, withoutValues } from './lines-of-values.ts';
import { signedIfKnown } from './signed.ts';

type Takes = Omit<TakesOf<'add'>, 'type'>;

/** Gives its ID. */
export function addAsset(now: Before, takes: Takes, all: Change): string {
  const { name, assetType, folder: called, status, assets } = takes;
  if ((status ?? assets) !== undefined) throw new Refused('Assets cannot hold other assets or have a manual status');
  if (assetType === undefined) throw new Refused(`Choose an asset type for ${name}`, 'assetType');
  if (called === undefined) throw new Refused(`Specify a folder for ${name}`, 'folder');
  const kind = assetTypeCalled(now, assetType);
  const folder = homeFor(all.root, called, (asset) => now.items.deleted(asset) !== undefined);
  const empty = {
    type: kind.type.id,
    name,
    about: null,
    tags: [],
    project_tags: [],
    properties: withoutValues(now.setup.properties, 'asset'),
    steps: stepsFor(kind.type),
    data: null,
    fork: null,
  };
  const { text, sets } = assetWith(now, kind.here, { text: empty, events: [] }, takes);
  refuseWithout(now.setup.properties, { type: 'asset', name }, { text, events: sets });
  const who = signedIfKnown(now, takes);
  const { id, place } = all.record('assets', text, { what: 'created', ...who }, takes.id);
  for (const set of sets) all.happened('assets', place, { ...set, ...who });
  checkAsset(now, kind.here, { kind: 'assets', id, place, text, parts: new Map(), events: [], folder });
  all.own(folder, id);
  return id;
}
