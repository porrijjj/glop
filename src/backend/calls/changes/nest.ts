/** Puts other work under a new record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { nestsUnder, nestsWork } from '#backend/rules/definitions.ts';
import { isSeveral } from '#backend/rules/properties.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import { changeable } from './changeable.ts';
import { inOrder, isSaved } from './lines-of-values.ts';
import { editValues } from './record-text.ts';

/** What nests work under records of this type. */
const wayUnder = ({ setup }: Before, type: string) =>
  setup.properties.withOwn.find((one) => nestsWork(one) && nestsUnder(one) === type);

/** Refuses a new record of a type that no work nests under. */
export function refuseNested(now: Before, type: string): void {
  if (!wayUnder(now, type)) throw new Refused(`Other work cannot belong to ${aRecord(type)}. Use --relates-to instead`);
}

/** Each of these says itself what it belongs to. One that can belong to several keeps those it has. */
export function nestUnder(
  now: Before,
  { id, type }: { readonly id: string; readonly type: string },
  work: readonly string[],
  all: Change,
): void {
  const way = wayUnder(now, type);
  if (!way) return;
  for (const called of work) {
    const { saved } = changeable(now, called);
    if (!isSaved(way, saved))
      throw new Refused(`${saved.text.name} cannot belong to ${aRecord(type)}, because it is ${aRecord(saved.type)}`);
    const withIt = (before: string | number | readonly (string | number)[] | null) =>
      isSeveral(way, saved) ? [...new Set([before ?? [], id].flat())] : id;
    editValues(
      saved,
      (values) => inOrder(Object.entries({ ...values, [way.id]: withIt(values[way.id] ?? null) })),
      all,
    );
  }
}
