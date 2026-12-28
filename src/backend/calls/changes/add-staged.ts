import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { homeFor } from '#backend/files/home.ts';
import { stagedWith } from './staged-text.ts';
import { stagedTypeCalled, stepsFor } from './staged-type.ts';
import { checkStaged } from './checked.ts';
import { refuseWithout, withoutValues } from './lines-of-values.ts';
import { signedIfKnown } from './signed.ts';

/** Gives its ID. */
export function addStaged(now: Before, takes: TakesOf<'add'>, all: Change): string {
  const { name, assetType, folder: called, status, assets } = takes;
  if ((status ?? assets) !== undefined) throw new Refused('Assets cannot hold other assets or have a manual status');
  if (assetType === undefined) throw new Refused(`Choose an asset type for ${name}`, 'assetType');
  if (called === undefined) throw new Refused(`Specify a folder for ${name}`, 'folder');
  const kind = stagedTypeCalled(now, assetType);
  const type = { type: takes.type, subtype: kind.type.id };
  const folder = homeFor(all.root, called, (work) => now.items.deleted(work) !== undefined);
  const empty = {
    ...type,
    name,
    about: null,
    mentions: [],
    files: [],
    properties: withoutValues(now.setup.properties, type.type, type.subtype),
    steps: stepsFor(kind.type),
    data: null,
    fork: null,
  };
  const { text, sets } = stagedWith(now, { ...type, text: empty, events: [] }, takes);
  refuseWithout(now.setup.properties, { ...type, name }, { text, events: sets });
  const who = signedIfKnown(now, takes);
  const { id, place } = all.record(text, { what: 'created', ...who }, takes.id);
  for (const set of sets) all.happened(place, { ...set, ...who });
  checkStaged(now, kind.here, { ...type, id, place, text, parts: new Map(), events: [], folder });
  all.own(folder, id);
  return id;
}
