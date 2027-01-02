import type { Now } from '#backend/cache/now.ts';
import { CATEGORY, type Choice, isOfUsers, type Property } from '#backend/cache/properties.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Given } from '#calls/call.ts';
import type { project as definition } from '#calls/project.ts';
import type { IconName } from '#calls/shapes/icons.ts';
import { noneOf } from '#backend/calls/none.ts';
import { namesApart } from './apart.ts';
import { drawnBy } from './drawn.ts';
import { broughtIn } from './types.ts';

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
  return [...definitions.types, ...broughtIn(setup)].find((one) => one.id === type)?.icon;
}

/** What its choices stand under in a filter, which is the status category of each status. */
function headingsOf({ choices = [] }: Property, { setup }: Now) {
  const used = new Set(choices.map(({ category }) => category));
  const all = setup.collections.properties.find(({ id }) => id === CATEGORY)?.choices ?? [];
  return all.filter(({ id }) => [...used].some((one) => one === id)).map(({ id, name }) => ({ id, name }));
}

/** A property the way whoever shows it has to know it. */
function propertyOf(property: Property, now: Now): Shown {
  const icon = iconOf(property, now);
  const headings = headingsOf(property, now);
  const { id, name, kind, about, color, names, choices, drawing } = property;
  return {
    id,
    name,
    kind,
    ...(about !== undefined && { about }),
    ...(icon !== undefined && { icon }),
    ...(color !== undefined && { color }),
    ...(names === true && { names }),
    ...(isOfUsers(property) && { users: true }),
    none: noneOf(property),
    ...(choices && { choices: choices.map(choiceOf) }),
    ...(headings.length > 0 && { headings }),
    ...(drawing && drawnBy(drawing)),
  };
}

/** All that the project has, each with a name that tells it apart. */
export function propertiesOf(now: Now): Shown[] {
  const { properties } = now.setup.collections;
  const nameOf = namesApart(now.setup);
  return properties.map((one) => Object.assign(propertyOf(one, now), { name: nameOf(one) }));
}
