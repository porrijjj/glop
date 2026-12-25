import type { Collection } from '#backend/cache/collections.ts';
import type { Everything } from '#backend/cache/everything.ts';
import { viewsOf } from '#backend/cache/pages.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Choice, Property } from '#backend/cache/properties.ts';
import type { Tab } from '#backend/cache/tabs.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Given } from '#calls/call.ts';
import type { project as definition } from '#calls/project.ts';
import type { Answers } from './does.ts';

type Shown = Given<(typeof definition)['gives']>;

function tabOf(tab: Tab, { setup }: Everything): Shown['sections'][number] {
  const { id, name, icon, views = [], filter } = tab;
  const collection = setup.collections.all.get(tab.data);
  // An extension's own view knows by itself what to show
  const { all, first } = collection ? viewsOf(tab, collection) : { all: views, first: views[0] ?? '' };
  return { id, name, ...(icon !== undefined && { icon }), views: [...all], first, filtered: filter.size > 0 };
}

const choiceOf = ({ id, name, about, tone, hollow, category }: Choice) => ({
  id,
  name,
  ...(about !== undefined && { about }),
  ...(tone && { tone }),
  ...(hollow === true && { hollow }),
  ...(category && { category }),
});

/** A property whose choices are all records of one type has the icon of that type. */
function iconOf({ id, icon, from, who }: Property, { items, setup }: Now): string | undefined {
  if (icon !== undefined) return icon;
  const lists = [...setup.collections.all.values()].filter(({ properties }) => properties.some((one) => one.id === id));
  const kinds = [...new Set(lists.flatMap((list) => list.kinds))];
  const type = who && items.areUsers(id, kinds) ? 'user' : from;
  return definitions.types.find((one) => one.id === type)?.icon;
}

function propertyOf(property: Property, now: Now): Shown['properties'][number] {
  const icon = iconOf(property, now);
  const { id, name, kind, color, names, all, none, choices } = property;
  return {
    id,
    name,
    kind,
    ...(icon !== undefined && { icon }),
    ...(color !== undefined && { color }),
    ...(names === true && { names }),
    ...(all !== undefined && { all }),
    ...(none !== undefined && { none }),
    ...(choices && { choices: choices.map(choiceOf) }),
  };
}

/** The collections that are about a type the most. One of several types shows what all of them do. */
function closest(type: string, collections: Iterable<Collection>): Collection[] {
  const own = [...collections].filter(({ types }) => types.includes(type));
  const few = Math.min(...own.map(({ types }) => types.length));
  return own.filter(({ types }) => types.length === few);
}

function typesOf({ setup }: Everything): Shown['types'] {
  return definitions.types.map(({ id, name, article, icon, picture, comments = false, document = false }) => {
    const own = closest(id, setup.collections.all.values());
    const column = own.find((one) => one.column !== undefined)?.column;
    const shows = [...new Set(own.flatMap((one) => one.shows))];
    return Object.assign(
      { id, name, article, icon, picture, shows, comments, document },
      column !== undefined && { column },
    );
  });
}

export const project: Answers<typeof definition> = (now) => {
  const { all, items, notices, setup, version } = now;
  return {
    version,
    name: setup.name,
    you: null,
    users: setup.team.flatMap(({ id, name }) => {
      const face = items.named(id)?.row.face;
      return face ? [{ id, name, face }] : [];
    }),
    pages: all.pages.map(({ id, name, icon, tabs }) =>
      Object.assign({ id, name, tabs: tabs.map((tab) => tabOf(tab, all)) }, icon !== undefined && { icon }),
    ),
    sections: all.sections.map(({ tab }) => tabOf(tab, all)),
    types: typesOf(all),
    properties: setup.collections.properties.map((one) => propertyOf(one, now)),
    workflow: definitions.workflow.map(({ id, name, tone, weak }) =>
      Object.assign({ id, name, tone }, weak && { weak }),
    ),
    fileTypes: [],
    notices: [...notices],
    extensions: Array.from(setup.areas.values(), ({ area: { id, name } }) => ({ id, name })),
  };
};
