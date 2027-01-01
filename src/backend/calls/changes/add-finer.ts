/** Adds a record whose finer type says which stages it goes through. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { keepWith, refuseHeld } from './add-staged.ts';
import { refusePlace } from './place-of-files.ts';
import { finerSaid } from './said-finer.ts';
import { finerCalled } from './staged-type.ts';

/** It is of a finer type, which says what it goes through. Gives its ID. */
export function addFiner(
  now: Before,
  above: Above,
  takes: TakesOf<'add'>,
  all: Parameters<typeof keepWith>[3],
): string {
  refuseHeld(takes, above.many);
  const { called, lacks, properties } = finerSaid(now, above, takes);
  if (called === undefined) throw new Refused(lacks);
  refusePlace(takes, above);
  return keepWith(now, finerCalled(now, above, called), { takes: { ...takes, properties } }, all);
}
