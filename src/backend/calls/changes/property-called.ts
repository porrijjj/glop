/** Which property of a record somebody means. */
import type { Added } from '#backend/cache/added.ts';
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import { Refused } from '#backend/cache/refused.ts';
import { calledIn } from '#backend/calls/meant.ts';
import { toUse } from '#backend/rules/lists.ts';
import { isCalculated, isFor, isOf } from '#backend/rules/properties.ts';
import { nearest } from '#backend/rules/names.ts';
import { aRecord, nameOf } from '#backend/rules/type-names.ts';
import { within } from '#backend/rules/sentence.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';

export { isSeveral } from '#backend/rules/properties.ts';

export interface For {
  readonly type: string;
  /** Such as its asset type. */
  readonly subtype?: string;
  /** The record. A new one has no ID that anything could name yet. */
  readonly itself?: { readonly id: string | undefined; readonly name: string };
}

/** One whose extension is missing, or that nobody can read, stays as it is, since nobody here knows what it can be. */
export function propertyCalled({ withOwn: all, whyWithout }: AddedProperties, called: string, whose: For): Added {
  const { type, subtype } = whose;
  const known = all.filter((one) => isOf(one, whose));
  const found = calledIn(known, called);
  if (found?.from[type] === 'itself')
    throw new Refused(
      `${found.name} cannot be set on ${aRecord(type)}; its value is always the ${nameOf(type)} itself`,
    );
  if (found && isCalculated(found, type)) throw new Refused(`${found.name} is calculated and cannot be set`);
  const why = found ? found.fixed : whyWithout(extensionOf(called));
  if (why !== undefined)
    throw new Refused(within(why, (one) => `Cannot change ${found?.name ?? called} until this is fixed: ${one}`));
  if (found) {
    const { choices } = found;
    return typeof choices === 'object' ? { ...found, choices: choices.filter((one) => isFor(one, subtype)) } : found;
  }
  const settable = known.filter((one) => !isCalculated(one, type));
  const near = nearest(settable, called);
  const instead = toUse(settable.map((one) => one.name)) || ' (none defined)';
  const isNone = `is not a property of ${aRecord(type)}`;
  throw new Refused(
    {
      page: `${called} ${isNone}${near ? `. Did you mean ${near.name}?` : instead}`,
      typed: `--${called} ${isNone}${near ? `. Did you mean --${near.id}?` : instead}`,
    },
    'properties',
  );
}

/** A value that the record can't have here, so that somebody can only remove it. */
export function strayCalled(
  { withOwn: all, whyWithout }: AddedProperties,
  called: string,
  values: Readonly<Record<string, unknown>>,
  whose: For,
) {
  const here = all.filter((one) => isOf({ types: one.types }, whose) || Object.hasOwn(values, one.id));
  const found = calledIn(here, called);
  const { id } = found ?? { id: called };
  const isHad = found !== undefined && isOf(found, whose) && !isCalculated(found, whose.type);
  const isKnown = isHad || whyWithout(extensionOf(id)) !== undefined;
  return Object.hasOwn(values, id) && !isKnown ? id : undefined;
}
