/** The values that a fork begins with. From then on they are its own. */
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import { type Saying, setting, type Values, valuesOf } from '#backend/files/values.ts';
import { isSeveral, valueProblems } from '#backend/rules/properties.ts';
import type { Whose } from '#backend/rules/shapes.ts';
import { isSaved } from './lines-of-values.ts';

/** Those of its origin for each property that it has too, as far as it can have them. */
export function valuesFor({ withOwn: properties, whyWithout }: AddedProperties, origin: Saying, whose: Whose): Values {
  const values = valuesOf(origin);
  const known = { ...whose, properties, isHere: (extension: string) => whyWithout(extension) === undefined };
  return Object.fromEntries(
    properties.flatMap((one): [string, Values[string]][] => {
      if (!isSaved(one, whose) || one.clearOnFork) return [];
      const own = [values[one.id] ?? []]
        .flat()
        .filter((value) => valueProblems({ [one.id]: value }, known).length === 0);
      const [first, ...others] = own;
      if (first === undefined) return [];
      if (isSeveral(one, whose)) return [[one.id, own]];
      return others.length === 0 ? [[one.id, first]] : [];
    }),
  );
}

/** What its file says of them, and what else happens to it, which is how Activity shows a value. */
export function asSaid({ withOwn }: AddedProperties, values: Values = {}) {
  const shown = new Set(withOwn.filter((one) => one.activity).map(({ id }) => id));
  const all = Object.entries(values);
  return {
    properties: Object.fromEntries(all.filter(([id]) => !shown.has(id))),
    sets: all.filter(([id]) => shown.has(id)).map(([id, value]) => setting(id, value)),
  };
}

type Setting = ReturnType<typeof setting>;
/** Whether both are about the same property. */
export const isSame = (one: Setting, other: Setting): boolean =>
  one.what === 'set' && other.what === 'set' && one.property === other.property;
