import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { assetCalled } from './changeable.ts';
import { choose } from './choose.ts';
import { inOrder, refuseWithout, withoutValues } from './lines-of-values.ts';
import { signedIfKnown } from './signed.ts';
import { taskWith } from './task-text.ts';

/** Each asset says itself which epics it is in. */
function gather(now: Before, assets: readonly string[], epic: string, all: Change): void {
  for (const name of assets) {
    const { place, type } = assetCalled(now, name);
    all.edit(formats.staged(type), textOf(place), (text) => {
      const epics = new Set([text.properties['epic'] ?? [], epic].flat().map(String));
      return { ...text, properties: inOrder(Object.entries({ ...text.properties, epic: [...epics] })) };
    });
  }
}

/** Gives its ID. */
export function addTask(now: Before, type: string, takes: TakesOf<'add'>, all: Change): string {
  const { name, status, assets } = takes;
  if ((takes.assetType ?? takes.folder) !== undefined)
    throw new Refused('Only assets can have an asset type or folder');
  if (assets && type !== 'epic') throw new Refused('Only epics can hold assets. Use --mentions instead');
  const { statuses } = now.setup;
  const first = status === undefined ? statuses[0] : choose(statuses, status, 'a status');
  if (!first) throw new Refused('This project has no statuses yet');
  const whose = { type, withoutSteps: true } as const;
  const empty: formats.Task = {
    type,
    name,
    about: null,
    mentions: [],
    files: [],
    properties: withoutValues(now.setup.properties, whose),
  };
  const who = signedIfKnown(now, takes);
  const { text, sets } = taskWith(now, { text: empty, events: [] }, takes);
  refuseWithout(now.setup.properties, { ...whose, name }, { text, events: sets });
  const { id, place } = all.record(text, { what: 'created', to: first.id, ...who }, takes.id);
  for (const set of sets) all.happened(place, { ...set, ...who });
  gather(now, assets ?? [], id, all);
  return id;
}
