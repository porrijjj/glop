/** The line that each property has in the file of a record. Two people who change different ones never touch the same. */
import { type Added, OF_GLOPPER } from '#backend/cache/added.ts';
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ByHandWork } from '#backend/files/formats.ts';
import { type Saying, valuesOf } from '#backend/files/values.ts';
import { byCharacter, idsOf } from '#backend/rules/lists.ts';
import { isCalculated, isOf } from '#backend/rules/properties.ts';
import { optionFor } from '#calls/shapes/option.ts';
import type { Whose } from '#backend/rules/shapes.ts';

type Values = ByHandWork['properties'];

const OWN = idsOf(OF_GLOPPER);

/** By their IDs, and those of Glopper last. */
export const inOrder = (values: Iterable<readonly [string, Values[string]]>): Values =>
  Object.fromEntries([...values].toSorted(([a], [b]) => OWN.indexOf(a) - OWN.indexOf(b) || byCharacter(a, b)));

/** Whether a record of this type says a value for it itself. */
export const isSaved = (one: Added, whose: Whose) => isOf(one, whose) && !isCalculated(one, whose);

/** For a new record, one for all that it can have, without a value. What Activity shows is only in what happened. */
export const withoutValues = ({ withOwn: all }: AddedProperties, whose: Whose): Values =>
  inOrder(all.filter((one) => isSaved(one, whose) && !one.activity).map(({ id }) => [id, null]));

interface New extends Whose {
  readonly name: string;
}

/** Refuses a new record without a value that everyone has to say who adds one. */
export function refuseWithout({ withOwn: all }: AddedProperties, { name, ...whose }: New, saying: Saying): void {
  const values = valuesOf(saying);
  const lacks = all.filter((one) => one.required === true && isSaved(one, whose) && values[one.id] === undefined);
  if (lacks.length > 0)
    throw new Refused(
      lacks.map(({ id, name: called }) => ({
        page: `Specify ${called} for ${name}`,
        typed: `Specify --${optionFor(id, all)} for ${name}`,
      })),
    );
}
