/** What somebody says for a property that holds for both of two records. Only one of them saves it, and either can take it back. */
import { holding } from '#backend/cache/relations.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { calledIn } from '#backend/calls/meant.ts';
import type { Change } from '#backend/files/change.ts';
import { editUser } from '#backend/files/team.ts';
import { BOTH_WAYS } from '#backend/rules/definitions.ts';
import { changeable, recordCalled } from './changeable.ts';
import { editValues } from './record-text.ts';
import { valueOf } from './value-text.ts';

type Said = NonNullable<TakesOf<'set'>['properties']>;
type Values = Parameters<Parameters<typeof editValues>[1]>[0];

/** Takes one record out of what another says for a property. */
function takeOut(
  now: Before,
  named: string,
  { from, property }: { from: string; property: string },
  all: Change,
): void {
  const without = (values: Values): Values => {
    const left = [values[property] ?? []].flat().filter((one) => one !== named);
    return { ...values, [property]: left.length > 0 ? left : null };
  };
  if (userWith(now.setup, from)) editUser(all, from, (user) => ({ ...user, properties: without(user.properties) }));
  else editValues(changeable(now, from).saved, without, all);
}

/**
 * The same without what others say already, since a record shows that as its own. Whoever isn't among the values any more no
 * longer says it either.
 */
export function ofBoth(now: Before, called: string, said: Said, all: Change): Said {
  const own = now.setup.properties.withOwn.filter(({ id }) => BOTH_WAYS.includes(id));
  return Object.fromEntries(
    Object.entries(said).map(([name, value]) => {
      const property = calledIn(own, name);
      if (!property) return [name, value];
      const { id } = recordCalled(now, called);
      const wanted = [value ?? []].flat().map((one) => valueOf(now, property, one));
      const others = holding(now.db, id, property.id);
      for (const from of others) if (!wanted.includes(from)) takeOut(now, id, { from, property: property.id }, all);
      const left = wanted.filter((one) => !others.includes(String(one)));
      return [name, left.length > 0 ? left : null];
    }),
  );
}
