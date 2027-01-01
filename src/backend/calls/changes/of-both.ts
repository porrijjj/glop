/** What somebody says for a property that holds for both of two records. Only one of them saves it, and either can take it back. */
import { holding } from '#backend/cache/relations.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { calledIn, together } from '#backend/calls/meant.ts';
import type { Change } from '#backend/files/change.ts';
import { editUser } from '#backend/files/team.ts';
import { BOTH_WAYS } from '#backend/rules/definitions.ts';
import { anyCalled, changeable, isChanged, recordCalled } from './changeable.ts';
import { editValues } from './record-text.ts';
import { valueOf } from './value-text.ts';

type Asked = Omit<TakesOf<'set'>, 'name' | 'by' | 'info'>;
type Said = NonNullable<Asked['properties']>;
type Values = Parameters<Parameters<typeof editValues>[1]>[0];

type Named = (string | number)[];
/** Changes whom another record names for a property. */
function edit(
  now: Before,
  { of, property }: { of: string; property: string },
  change: (named: Named) => Named,
  all: Change,
): void {
  const changed = (values: Values): Values => {
    const named = change([values[property] ?? []].flat());
    return { ...values, [property]: named.length > 0 ? named : null };
  };
  if (userWith(now.setup, of)) editUser(all, of, (user) => ({ ...user, properties: changed(user.properties) }));
  else editValues(changeable(now, of).saved, changed, all);
}

const bothWaysIn = ({ setup }: Before) => setup.properties.withOwn.filter(({ id }) => BOTH_WAYS.includes(id));
type Property = ReturnType<typeof bothWaysIn>[number];

/** Takes a record out of all others that name it and that `value` doesn't. Gives those of the value that don't name it yet. */
function onlyNew(now: Before, id: string, property: Property, value: Said[string], all: Change): Named {
  const wanted = [value ?? []].flat().map((one) => valueOf(now, property, one));
  const others = holding(now.db, id, property.id);
  for (const of of others)
    if (!wanted.includes(of))
      edit(now, { of, property: property.id }, (named) => named.filter((one) => one !== id), all);
  return wanted.filter((one) => !others.includes(String(one)));
}

/**
 * The same without what others say already, since a record shows that as its own. Whoever isn't among the values any more no
 * longer says it either.
 */
export function ofBoth(now: Before, called: string, said: Said, all: Change): Said {
  const own = bothWaysIn(now);
  return Object.fromEntries(
    together(Object.entries(said), own).map(([name, value]) => {
      const property = calledIn(own, name);
      if (!property) return [name, value];
      const left = onlyNew(now, recordCalled(now, called).id, property, value, all);
      return [name, left.length > 0 ? left : null];
    }),
  );
}

/**
 * The same for a record that has no file of its own here, such as a guide, so all others say it. Gives its ID, or nothing
 * when something else is asked too, or for a record that says it itself.
 */
export function setOnOthers(
  now: Before,
  called: string,
  { properties = {}, ...rest }: Asked,
  all: Change,
): string | undefined {
  const own = bothWaysIn(now);
  const asked = together(Object.entries(properties), own).map(([name, value]) => ({
    property: calledIn(own, name),
    value,
  }));
  if (asked.some(({ property }) => !property) || Object.values(rest).some((one) => one !== undefined)) return undefined;
  const record = anyCalled(now, called);
  if (isChanged(record)) return undefined;
  for (const { property, value } of asked)
    if (property)
      for (const other of onlyNew(now, record.id, property, value, all))
        edit(now, { of: String(other), property: property.id }, (named) => [...named, record.id], all);
  return record.id;
}
