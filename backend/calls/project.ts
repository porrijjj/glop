import type { Collection } from '#backend/cache/collections.ts';
import type { Everything } from '#backend/cache/everything.ts';
import { viewsOf } from '#backend/cache/pages.ts';
import type { Choice, Property } from '#backend/cache/properties.ts';
import { itemOf, recordAt } from '#backend/cache/stored.ts';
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

function propertyOf(property: Property): Shown['properties'][number] {
  const { id, name, kind, icon, names, all, none, choices } = property;
  return {
    id,
    name,
    kind,
    ...(icon !== undefined && { icon }),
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

export const project: Answers<typeof definition> = ({ all, db, notices, setup, version }) => ({
  version,
  name: setup.name,
  you: null,
  users: setup.team.flatMap(({ id, name }) => {
    const item = itemOf(db, id);
    const face = item === undefined ? undefined : recordAt(db, item).row.face;
    return face ? [{ id, name, face }] : [];
  }),
  pages: all.pages.map(({ id, name, icon, tabs }) =>
    Object.assign({ id, name, tabs: tabs.map((tab) => tabOf(tab, all)) }, icon !== undefined && { icon }),
  ),
  sections: all.sections.map(({ tab }) => tabOf(tab, all)),
  types: typesOf(all),
  properties: setup.collections.properties.map(propertyOf),
  workflow: definitions.workflow.map(({ id, name, tone, weak }) => Object.assign({ id, name, tone }, weak && { weak })),
  fileTypes: [],
  notices: [...notices],
  extensions: Array.from(setup.areas.values(), ({ area: { id, name } }) => ({ id, name })),
});
