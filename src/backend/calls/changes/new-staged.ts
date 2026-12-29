/** Saves a new record with stages. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { madeOf } from '#backend/files/places.ts';
import { firstOf } from '#backend/rules/staged-type.ts';
import { checkStaged } from './checked.ts';
import { namedFirst } from './named-first.ts';
import { refuseWithout, withoutValues } from './lines-of-values.ts';
import { signedIfKnown } from './signed.ts';
import { stagedWith } from './staged-text.ts';
import type { Found } from './staged-type.ts';

interface New {
  readonly takes: TakesOf<'add'>;
  readonly folder: string | undefined;
}

/** Saves it with every stage it has to go through. */
export function addWith(now: Before, { here, type }: Found, { takes, folder }: New, all: Change) {
  const { name } = takes;
  const { record } = type;
  const empty = {
    ...record,
    name,
    about: null,
    mentions: [],
    files: [],
    properties: withoutValues(now.setup.properties, record),
    steps: firstOf(type).map(({ id }) => ({ stage: id })),
    data: null,
    fork: null,
  };
  const { others, nameFirst } = namedFirst(now, takes);
  const { text, sets } = stagedWith(now, { ...record, text: empty, events: [] }, others);
  refuseWithout(now.setup.properties, { ...record, name }, { text, events: sets });
  const who = signedIfKnown(now, takes);
  const made = all.record(text, { what: 'created', ...who }, takes.id);
  const { place } = made;
  for (const set of sets) all.happened(place, { ...set, ...who });
  const whole = { ...record, ...made, stagedType: type.id, text, parts: new Map(), events: [] };
  const left = checkStaged(now, here, { ...whole, folder: folder ?? madeOf(place) });
  nameFirst({ place, type }, left, all);
  return made;
}
