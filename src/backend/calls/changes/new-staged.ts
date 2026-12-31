/** Saves a new record with stages. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { putPart } from '#backend/files/parts.ts';
import { madeOf } from '#backend/files/places.ts';
import { checkStaged } from './checked.ts';
import { namedFirst } from './named-first.ts';
import { type Begins, newText, type Says } from './new-text.ts';
import { signedIfKnown } from './signed.ts';
import type { Found } from './staged-type.ts';

interface New {
  readonly takes: Says & Pick<TakesOf<'add'>, 'id' | 'by' | 'info'>;
  readonly folder: string | undefined;
  readonly fork?: Begins;
}

/** Saves it with every stage it has to go through. */
export function addWith(now: Before, { here, type }: Found, { takes, folder, fork }: New, all: Change) {
  const { record } = type;
  const { others, nameFirst } = namedFirst(now, takes);
  const { text, sets } = newText(now, type, others, fork);
  const who = signedIfKnown(now, takes);
  const made = all.record(text, { what: 'created', ...who }, takes.id);
  const { place } = made;
  const parts = new Map(fork?.parts);
  for (const [id, part] of parts) putPart(all, place, id, part);
  for (const set of sets) all.happened(place, { ...set, ...who });
  const whole = { ...record, ...made, stagedType: type.id, text, parts, events: [] };
  const left = checkStaged(now, here, { ...whole, folder: folder ?? madeOf(place) });
  nameFirst({ place, type }, left, all);
  return made;
}
