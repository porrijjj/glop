import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { assetCalled } from './changeable.ts';
import { choose } from './choose.ts';
import { withoutValues } from './lines-of-values.ts';
import { signedIfKnown, someone, userIn } from './signed.ts';
import { taskWith } from './task-text.ts';

type Takes = Omit<TakesOf<'add'>, 'type'> & { readonly type: 'epic' | 'task' };

/** Each asset says itself which epics it is in. */
function gather(now: Before, assets: readonly string[], epic: string, all: Change): void {
  for (const name of assets) {
    all.edit(formats.asset, textOf('assets', assetCalled(now, name).place), (text) => ({
      ...text,
      epics: [...new Set([...text.epics, epic])],
    }));
  }
}

/** Gives its ID. */
export function addTask(now: Before, takes: Takes, all: Change): string {
  const { type, name, requestedBy, assignee, status, assets } = takes;
  if (requestedBy === undefined) throw new Refused(`Specify who requested ${name}`, 'requestedBy');
  if ((takes.assetType ?? takes.folder) !== undefined)
    throw new Refused('Only assets can have an asset type or folder');
  if (assets && type === 'task') throw new Refused('Only epics can hold assets. Use --mentions on a task instead');
  const { statuses } = now.setup;
  const first = status === undefined ? statuses[0] : choose(statuses, status, 'a status');
  if (!first) throw new Refused('This project has no statuses yet');
  const empty: formats.Task = {
    type,
    name,
    about: null,
    requested_by: someone(now, requestedBy),
    epic: null,
    branch: null,
    pull_request: null,
    mentions: [],
    files: [],
    properties: withoutValues(now.setup.properties, type),
  };
  const who = signedIfKnown(now, takes);
  const text = taskWith(now, empty, takes);
  const { id, place } = all.record('tasks', text, { what: 'created', to: first.id, ...who }, takes.id);
  if (assignee !== undefined)
    all.happened('tasks', place, { what: 'assigned', to: { user: userIn(now, assignee) }, ...who });
  gather(now, assets ?? [], id, all);
  return id;
}
