import type { Now } from '#backend/cache/now.ts';
import type { Choice, Property } from '#backend/cache/properties.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Given } from '#calls/call.ts';
import type { project as definition } from '#calls/project.ts';
import type { IconName } from '#calls/shapes/icons.ts';
import { noneOf } from '#backend/calls/none.ts';
import { drawnBy } from './drawn.ts';

type Shown = Given<(typeof definition)['gives']>['properties'][number];

const choiceOf = ({ id, name, about, tone, hollow, category, types }: Choice) => ({
  id,
  name,
  ...(about !== undefined && { about }),
  ...(tone && { tone }),
  ...(hollow === true && { hollow }),
  ...(category && { category }),
  ...(types && { types: [...types] }),
});

/** A property whose choices are all records of one type has the icon of that type. */
function iconOf({ id, icon, from, of = [], who }: Property, { items, setup }: Now): IconName | undefined {
  if (icon !== undefined) return icon;
  const lists = [...setup.collections.all.values()].filter(({ properties }) => properties.some((one) => one.id === id));
  const kinds = [...new Set(lists.flatMap((list) => list.kinds))];
  const [only, ...others] = of;
  const named = others.length === 0 ? only : undefined;
  const type = who && items.areUsers(id, kinds) ? 'user' : (from ?? named);
  return definitions.types.find((one) => one.id === type)?.icon;
}

/** A property the way whoever shows it has to know it. */
export function propertyOf(property: Property, now: Now): Shown {
  const icon = iconOf(property, now);
  const { id, name, kind, about, color, names, stands, choices, drawing } = property;
  return {
    id,
    name,
    kind,
    ...(about !== undefined && { about }),
    ...(icon !== undefined && { icon }),
    ...(color !== undefined && { color }),
    ...(names === true && { names }),
    ...(stands && { stands }),
    none: noneOf(property),
    ...(choices && { choices: choices.map(choiceOf) }),
    ...(drawing && drawnBy(drawing)),
  };
}
