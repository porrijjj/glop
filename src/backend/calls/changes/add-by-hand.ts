import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import type * as formats from '#backend/files/formats.ts';
import { recordsOf, sentence } from '#backend/rules/type-names.ts';
import { choose } from './choose.ts';
import { refuseWithout, withoutValues } from './lines-of-values.ts';
import { nestUnder, refuseNested } from './nest.ts';
import { signedBy } from './signed.ts';
import { byHandWith } from './by-hand-text.ts';

/** Gives its ID. */
export function addByHand(now: Before, type: string, takes: TakesOf<'add'>, all: Change): string {
  const { name, status, work } = takes;
  if ((takes.assetType ?? takes.folder) !== undefined)
    throw new Refused(`${sentence(recordsOf(type))} cannot have an asset type or folder`);
  if (work) refuseNested(now, type);
  const { statuses } = now.setup;
  const first = status === undefined ? statuses[0] : choose(statuses, status, 'a status');
  if (!first) throw new Refused('This project has no statuses yet');
  const whose = { type, withoutSteps: true } as const;
  const empty: formats.ByHandWork = {
    type,
    name,
    about: null,
    files: [],
    properties: withoutValues(now.setup.properties, whose),
  };
  const who = signedBy(now, takes);
  const { text, sets } = byHandWith(now, { text: empty, events: [] }, takes);
  refuseWithout(now.setup.properties, { ...whose, name }, { text, events: sets });
  const { id, place } = all.record(text, { what: 'created', to: first.id, who }, takes.id);
  for (const set of sets) all.happened(place, { ...set, who });
  nestUnder(now, { id, type }, work ?? [], all);
  return id;
}
